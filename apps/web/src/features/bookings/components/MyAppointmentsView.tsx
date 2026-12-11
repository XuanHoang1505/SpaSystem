import { AlertCircleIcon, CalendarDaysIcon, RefreshCwIcon, XIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type {
  AppointmentStatus,
  MyAppointmentListItem,
  MyAppointmentScope,
} from '@spa/shared-types';
import { AccountPage } from '@/components/layout/AccountLayout/AccountPage';
import {
  DataTableDateRangeFilter,
  type DataTableDateRangePreset,
} from '@/components/shared/DataTable';
import { EmptyState } from '@/components/shared/EmptyState/EmptyState';
import { SimplePager } from '@/components/shared/SimplePager/SimplePager';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { OrdersErrorState } from '@/features/orders';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { addDays, vietnamNow } from '@/lib/formatting/vietnamTime';
import { cn } from '@/lib/utils';
import { appointmentStatusBadge } from '../appointmentStatus';
import { useMyAppointments } from '../hooks/useMyAppointments';
import { AppointmentCard } from './AppointmentCard';
import { CancelAppointmentDialog } from './CancelAppointmentDialog';
import { RescheduleDialog } from './RescheduleDialog';

const PAGE_SIZE = 10;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const scopes: readonly { value: MyAppointmentScope; label: string }[] = [
  { value: 'upcoming', label: 'Sắp tới' },
  { value: 'past', label: 'Đã qua' },
  { value: 'cancelled', label: 'Đã hủy' },
];

const scopeStatuses: Record<MyAppointmentScope, readonly AppointmentStatus[]> = {
  upcoming: ['held', 'pending_confirmation', 'confirmed'],
  past: ['completed', 'no_show'],
  cancelled: ['cancelled', 'hold_expired'],
};

const emptyTitle: Record<MyAppointmentScope, string> = {
  upcoming: 'Bạn chưa có lịch hẹn nào sắp tới',
  past: 'Chưa có lịch hẹn đã qua',
  cancelled: 'Bạn chưa hủy lịch hẹn nào',
};

const parseScope = (value: string | null): MyAppointmentScope =>
  scopes.find((scope) => scope.value === value)?.value ?? 'upcoming';

const parseStatus = (
  value: string | null,
  scope: MyAppointmentScope,
): AppointmentStatus | undefined => scopeStatuses[scope].find((status) => status === value);

const parseDate = (value: string | null) => (value && DATE.test(value) ? value : undefined);

const parsePage = (value: string | null) => {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
};

/** SCR-W14 — Lịch hẹn của tôi (UC-SPA-16): tabs, status & date range filters, ticket cards, reschedule & cancel. */
export function MyAppointmentsView() {
  useDocumentTitle('Lịch hẹn của tôi');
  const [search, setSearch] = useSearchParams();
  const scope = parseScope(search.get('scope'));
  const status = parseStatus(search.get('status'), scope);
  const fromDate = parseDate(search.get('fromDate'));
  const toDate = parseDate(search.get('toDate'));
  const pageNumber = parsePage(search.get('page'));

  const [draftDates, setDraftDates] = useState({ from: fromDate ?? '', to: toDate ?? '' });
  const [syncedDates, setSyncedDates] = useState({ from: fromDate ?? '', to: toDate ?? '' });
  if ((fromDate ?? '') !== syncedDates.from || (toDate ?? '') !== syncedDates.to) {
    const next = { from: fromDate ?? '', to: toDate ?? '' };
    setSyncedDates(next);
    setDraftDates(next);
  }

  const rangeError =
    draftDates.from && draftDates.to && draftDates.to < draftDates.from
      ? 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.'
      : null;

  const query = useMyAppointments({
    scope,
    status,
    fromDate,
    toDate,
    pageNumber,
    pageSize: PAGE_SIZE,
  });

  const [rescheduling, setRescheduling] = useState<MyAppointmentListItem | null>(null);
  const [cancelling, setCancelling] = useState<MyAppointmentListItem | null>(null);
  const data = query.data;

  const presets = useMemo<readonly DataTableDateRangePreset[]>(() => {
    const today = vietnamNow().date;
    const yearStart = `${today.slice(0, 4)}-01-01`;
    if (scope === 'upcoming') {
      return [
        { id: 'today', label: 'Hôm nay', fromDate: today, toDate: today },
        { id: 'next7', label: '7 ngày tới', fromDate: today, toDate: addDays(today, 6) },
        { id: 'next30', label: '30 ngày tới', fromDate: today, toDate: addDays(today, 29) },
      ];
    }
    return [
      { id: 'today', label: 'Hôm nay', fromDate: today, toDate: today },
      { id: 'last30', label: '30 ngày qua', fromDate: addDays(today, -29), toDate: today },
      { id: 'last90', label: '90 ngày qua', fromDate: addDays(today, -89), toDate: today },
      { id: 'thisYear', label: 'Năm nay', fromDate: yearStart, toDate: today },
    ];
  }, [scope]);

  const activeFilterCount = [Boolean(status), Boolean(fromDate || toDate)].filter(Boolean).length;
  const hasFilters = activeFilterCount > 0;

  const update = (next: {
    scope: MyAppointmentScope;
    status?: AppointmentStatus;
    fromDate?: string;
    toDate?: string;
    page?: number;
  }) => {
    const params = new URLSearchParams();
    if (next.scope !== 'upcoming') params.set('scope', next.scope);
    if (next.status) params.set('status', next.status);
    if (next.fromDate) params.set('fromDate', next.fromDate);
    if (next.toDate) params.set('toDate', next.toDate);
    if (next.page && next.page > 1) params.set('page', String(next.page));
    setSearch(params);
  };

  const handleScopeChange = (nextScope: MyAppointmentScope) => {
    setDraftDates({ from: '', to: '' });
    update({ scope: nextScope });
  };

  const handleDateRangeChange = (next: { fromDate: string; toDate: string }) => {
    setDraftDates({ from: next.fromDate, to: next.toDate });
    if (next.fromDate && next.toDate && next.toDate < next.fromDate) return;
    update({
      scope,
      status,
      fromDate: next.fromDate || undefined,
      toDate: next.toDate || undefined,
    });
  };

  const handleResetFilters = () => {
    setDraftDates({ from: '', to: '' });
    update({ scope });
  };

  return (
    <AccountPage
      breadcrumbs={[
        { label: 'Trang chủ', to: '/' },
        { label: 'Tài khoản', to: '/account' },
        { label: 'Lịch hẹn của tôi' },
      ]}
      title="Lịch hẹn của tôi"
      actions={
        <Button asChild>
          <Link to="/services">Đặt lịch hẹn mới</Link>
        </Button>
      }
      toolbar={
        <div className="space-y-2">
          <div className="flex flex-col gap-3 border-b lg:flex-row lg:items-end lg:justify-between">
            <div role="group" aria-label="Nhóm lịch hẹn" className="flex gap-6">
              {scopes.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={scope === value}
                  onClick={() => handleScopeChange(value)}
                  className={cn(
                    '-mb-px border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
                    scope === value
                      ? 'border-primary font-semibold text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pb-2">
              <Select
                value={status ?? 'all'}
                onValueChange={(val) =>
                  update({
                    scope,
                    status: val === 'all' ? undefined : (val as AppointmentStatus),
                    fromDate,
                    toDate,
                  })
                }
              >
                <SelectTrigger aria-label="Lọc theo trạng thái" className="h-9 w-44 text-sm">
                  <SelectValue placeholder="Tất cả trạng thái" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả trạng thái</SelectItem>
                  {scopeStatuses[scope].map((value) => (
                    <SelectItem key={value} value={value}>
                      {appointmentStatusBadge(value).label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <DataTableDateRangeFilter
                fromDate={draftDates.from}
                toDate={draftDates.to}
                onChange={handleDateRangeChange}
                presets={presets}
                placeholder="Khoảng ngày"
                invalid={Boolean(rangeError)}
                errorMessage={rangeError}
                fromInputId="my-bookings-from-date"
                toInputId="my-bookings-to-date"
                ariaLabel="Chọn khoảng ngày lịch hẹn"
              />

              {hasFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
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
                aria-label="Làm mới danh sách lịch hẹn"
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
        <div data-testid="appointments-skeleton" className="space-y-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-36 w-full rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <OrdersErrorState
          error={query.error}
          title="Không tải được lịch hẹn"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : data && data.items.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={CalendarDaysIcon}
            title="Không có lịch hẹn nào phù hợp"
            description="Thử thay đổi trạng thái hoặc khoảng ngày để xem thêm lịch hẹn."
            action={
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Đặt lại bộ lọc
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={CalendarDaysIcon}
            title={emptyTitle[scope]}
            action={
              scope === 'upcoming' ? (
                <Button asChild>
                  <Link to="/services">Đặt lịch hẹn</Link>
                </Button>
              ) : undefined
            }
          />
        )
      ) : (
        data && (
          <div aria-busy={query.isPlaceholderData} className="space-y-3">
            {data.items.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                onReschedule={setRescheduling}
                onCancel={setCancelling}
              />
            ))}
            <SimplePager
              pageNumber={data.pageNumber}
              totalPages={data.totalPages}
              onPageChange={(page) => update({ scope, status, fromDate, toDate, page })}
            />
          </div>
        )
      )}

      <RescheduleDialog appointment={rescheduling} onClose={() => setRescheduling(null)} />
      <CancelAppointmentDialog appointment={cancelling} onClose={() => setCancelling(null)} />
    </AccountPage>
  );
}
