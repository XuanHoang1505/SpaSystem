import { AlertCircleIcon, ReceiptTextIcon, RefreshCwIcon, XIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { MyOrderListItem, OrderStatus } from '@spa/shared-types';
import { AccountPage } from '@/components/layout/AccountLayout/AccountPage';
import {
  DataTableDateRangeFilter,
  type DataTableDateRangePreset,
} from '@/components/shared/DataTable';
import { EmptyState } from '@/components/shared/EmptyState/EmptyState';
import { SimplePager } from '@/components/shared/SimplePager/SimplePager';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { addDays, vietnamNow } from '@/lib/formatting/vietnamTime';
import { cn } from '@/lib/utils';
import { useCancelOrder } from '../hooks/useCancelOrder';
import { useMyOrders } from '../hooks/useMyOrders';
import { orderStatusBadge } from '../orderStatus';
import { CancelOrderDialog } from './CancelOrderDialog';
import { OrderCard } from './OrderCard';
import { OrderDetailSheet } from './OrderDetailSheet';
import { OrdersErrorState } from './OrdersErrorState';

const PAGE_SIZE = 10;
const statuses: readonly OrderStatus[] = ['pending_payment', 'paid', 'expired', 'cancelled'];

const parseStatus = (value: string | null): OrderStatus | undefined =>
  statuses.find((status) => status === value);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const parseDate = (value: string | null) => (value && DATE.test(value) ? value : undefined);
const parsePage = (value: string | null) => {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
};

/** SCR-W19 — Đơn hàng của tôi (UC-SPA-12): filter by status & date range, detail, pay again, cancel. */
export function MyOrdersView() {
  useDocumentTitle('Đơn hàng của tôi');
  const cancelOrder = useCancelOrder();
  const [search, setSearch] = useSearchParams();
  const status = parseStatus(search.get('status'));
  const pageNumber = parsePage(search.get('page'));
  const fromDate = parseDate(search.get('fromDate'));
  const toDate = parseDate(search.get('toDate'));
  const query = useMyOrders({ status, fromDate, toDate, pageNumber, pageSize: PAGE_SIZE });

  // Keep invalid draft dates locally so the user sees the message without firing an invalid API query.
  const [draft, setDraft] = useState({ from: fromDate ?? '', to: toDate ?? '' });
  const [syncedDates, setSyncedDates] = useState({ from: fromDate ?? '', to: toDate ?? '' });
  if ((fromDate ?? '') !== syncedDates.from || (toDate ?? '') !== syncedDates.to) {
    const next = { from: fromDate ?? '', to: toDate ?? '' };
    setSyncedDates(next);
    setDraft(next);
  }

  const rangeError =
    draft.from && draft.to && draft.to < draft.from
      ? 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.'
      : null;

  const activeFilterCount = [Boolean(status), Boolean(fromDate || toDate)].filter(Boolean).length;
  const filtered = activeFilterCount > 0;
  const [viewing, setViewing] = useState<MyOrderListItem | null>(null);
  const [cancelling, setCancelling] = useState<MyOrderListItem | null>(null);
  const data = query.data;

  const presets = useMemo<readonly DataTableDateRangePreset[]>(() => {
    const today = vietnamNow().date;
    const monthStart = `${today.slice(0, 8)}01`;
    return [
      { id: 'today', label: 'Hôm nay', fromDate: today, toDate: today },
      { id: 'last7', label: '7 ngày qua', fromDate: addDays(today, -6), toDate: today },
      { id: 'last30', label: '30 ngày qua', fromDate: addDays(today, -29), toDate: today },
      { id: 'thisMonth', label: 'Tháng này', fromDate: monthStart, toDate: today },
    ];
  }, []);

  const update = (next: {
    status?: OrderStatus;
    fromDate?: string;
    toDate?: string;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    if (next.status) params.set('status', next.status);
    if (next.fromDate) params.set('fromDate', next.fromDate);
    if (next.toDate) params.set('toDate', next.toDate);
    if (next.page && next.page > 1) params.set('page', String(next.page));
    setSearch(params);
  };

  const handleDateRangeChange = (next: { fromDate: string; toDate: string }) => {
    setDraft({ from: next.fromDate, to: next.toDate });
    if (next.fromDate && next.toDate && next.toDate < next.fromDate) return;
    update({
      status,
      fromDate: next.fromDate || undefined,
      toDate: next.toDate || undefined,
    });
  };

  const handleReset = () => {
    setDraft({ from: '', to: '' });
    update({});
  };

  return (
    <AccountPage
      breadcrumbs={[
        { label: 'Trang chủ', to: '/' },
        { label: 'Tài khoản', to: '/account' },
        { label: 'Đơn hàng của tôi' },
      ]}
      title="Đơn hàng của tôi"
      toolbar={
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Lọc theo trạng thái"
              className="flex flex-wrap items-center gap-1.5 sm:gap-2"
            >
              {[undefined, ...statuses].map((value) => (
                <button
                  key={value ?? 'all'}
                  type="button"
                  aria-pressed={status === value}
                  onClick={() => update({ status: value, fromDate, toDate })}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                    status === value
                      ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                      : 'border-border/70 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
                  )}
                >
                  {value ? orderStatusBadge(value).label : 'Tất cả'}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DataTableDateRangeFilter
                fromDate={draft.from}
                toDate={draft.to}
                onChange={handleDateRangeChange}
                presets={presets}
                placeholder="Ngày tạo"
                invalid={Boolean(rangeError)}
                errorMessage={rangeError}
                fromInputId="my-orders-from-date"
                toInputId="my-orders-to-date"
                ariaLabel="Chọn khoảng ngày tạo đơn hàng"
              />

              {filtered && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-3.5" aria-hidden="true" />
                  <span>Đặt lại</span>
                  <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[11px] leading-none text-foreground">
                    {activeFilterCount}
                  </span>
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void query.refetch()}
                disabled={query.isFetching && !query.isPending}
                aria-label="Làm mới danh sách đơn hàng"
                className="h-9 gap-1.5 text-xs"
              >
                <RefreshCwIcon
                  className={cn('size-3.5', query.isFetching && !query.isPending && 'animate-spin')}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Làm mới</span>
              </Button>
            </div>
          </div>

          {rangeError && (
            <p role="alert" className="flex items-center gap-1.5 text-xs text-destructive">
              <AlertCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{rangeError}</span>
            </p>
          )}
        </div>
      }
    >
      {query.isPending ? (
        <div data-testid="orders-skeleton" className="space-y-4">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-36 w-full rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <OrdersErrorState
          error={query.error}
          title="Không tải được danh sách đơn hàng"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : data && data.items.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={ReceiptTextIcon}
            title="Không có đơn hàng nào phù hợp"
            action={
              <Button variant="outline" onClick={handleReset}>
                Xem tất cả đơn
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={ReceiptTextIcon}
            title="Bạn chưa có đơn hàng nào"
            description="Đơn hàng sẽ xuất hiện ở đây sau khi bạn đặt mua dịch vụ hoặc gói liệu trình."
            action={
              <Button asChild>
                <Link to="/services">Khám phá dịch vụ</Link>
              </Button>
            }
          />
        )
      ) : (
        data && (
          <div aria-busy={query.isPlaceholderData} className="space-y-3">
            {data.items.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                onView={setViewing}
                onCancel={setCancelling}
              />
            ))}
            <SimplePager
              pageNumber={data.pageNumber}
              totalPages={data.totalPages}
              onPageChange={(page) => update({ status, fromDate, toDate, page })}
            />
          </div>
        )
      )}

      <OrderDetailSheet order={viewing} onClose={() => setViewing(null)} />
      <CancelOrderDialog
        order={cancelling}
        onClose={() => setCancelling(null)}
        cancel={cancelOrder}
      />
    </AccountPage>
  );
}
