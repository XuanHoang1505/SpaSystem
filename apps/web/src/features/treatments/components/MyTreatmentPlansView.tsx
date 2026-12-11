import { CalendarClockIcon, RefreshCwIcon, SearchIcon, SparklesIcon, XIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { TreatmentPlanStatus } from '@spa/shared-types';
import { AccountPage } from '@/components/layout/AccountLayout/AccountPage';
import { EmptyState } from '@/components/shared/EmptyState/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { foldText } from '@/lib/text';
import { cn } from '@/lib/utils';
import { useMyTreatments } from '../hooks/useMyTreatments';
import { TreatmentPlanCard } from './TreatmentPlanCard';

type StatusFilter = 'all' | TreatmentPlanStatus;

const filterOptions: readonly { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'in_progress', label: 'Đang thực hiện' },
  { value: 'not_started', label: 'Chưa bắt đầu' },
  { value: 'completed', label: 'Hoàn thành' },
  { value: 'paused', label: 'Tạm dừng' },
  { value: 'cancelled', label: 'Đã hủy' },
];

const SEARCH_DELAY_MS = 250;

export function MyTreatmentPlansView() {
  useDocumentTitle('Liệu trình của tôi');
  const [searchParams, setSearchParams] = useSearchParams();

  const statusParam = searchParams.get('status') as TreatmentPlanStatus | null;
  const currentStatus: StatusFilter =
    statusParam &&
    ['in_progress', 'not_started', 'completed', 'paused', 'cancelled'].includes(statusParam)
      ? statusParam
      : 'all';

  const searchQuery = searchParams.get('q') ?? '';
  const [draftSearch, setDraftSearch] = useState(searchQuery);
  const [syncedSearch, setSyncedSearch] = useState(searchQuery);

  if (searchQuery !== syncedSearch) {
    setSyncedSearch(searchQuery);
    if (draftSearch.trim() !== searchQuery.trim()) {
      setDraftSearch(searchQuery);
    }
  }

  useEffect(() => {
    const trimmed = draftSearch.trim();
    if (trimmed === searchQuery.trim()) return;
    const timer = setTimeout(() => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (trimmed) next.set('q', trimmed);
          else next.delete('q');
          return next;
        },
        { replace: true },
      );
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draftSearch, searchQuery, setSearchParams]);

  const apiStatus = currentStatus === 'all' ? undefined : currentStatus;
  const { data: plans, isLoading, isFetching, isError, refetch } = useMyTreatments(apiStatus);

  const filteredPlans = useMemo(() => {
    if (!plans) return [];
    if (!draftSearch.trim()) return plans;
    const query = foldText(draftSearch.trim());
    return plans.filter((plan) => foldText(plan.packageName).includes(query));
  }, [plans, draftSearch]);

  const activeFilterCount = [currentStatus !== 'all', Boolean(draftSearch.trim())].filter(
    Boolean,
  ).length;

  const handleStatusChange = (status: StatusFilter) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (status === 'all') {
        next.delete('status');
      } else {
        next.set('status', status);
      }
      return next;
    });
  };

  const handleClearFilters = () => {
    setDraftSearch('');
    setSearchParams(new URLSearchParams());
  };

  return (
    <AccountPage
      breadcrumbs={[
        { label: 'Trang chủ', to: '/' },
        { label: 'Tài khoản', to: '/account' },
        { label: 'Liệu trình của tôi' },
      ]}
      title="Liệu trình của tôi"
      toolbar={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {filterOptions.map((opt) => {
              const active = currentStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleStatusChange(opt.value)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                    active
                      ? 'border-primary bg-primary text-primary-foreground shadow-xs'
                      : 'border-border/70 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-[200px] flex-1 sm:w-60 sm:flex-initial">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Tìm theo tên gói liệu trình"
                placeholder="Tìm theo tên gói..."
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
                className="h-9 bg-card pl-9 text-sm"
              />
            </div>

            {activeFilterCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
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
              onClick={() => void refetch()}
              disabled={isFetching && !isLoading}
              aria-label="Làm mới danh sách liệu trình"
              className="h-9 gap-1.5 text-xs"
            >
              <RefreshCwIcon
                className={cn('size-3.5', isFetching && !isLoading && 'animate-spin')}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Làm mới</span>
            </Button>
          </div>
        </div>
      }
    >
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState
          title="Không thể tải danh sách liệu trình"
          message="Đã xảy ra lỗi khi kết nối máy chủ. Vui lòng thử lại sau."
          onRetry={() => refetch()}
        />
      ) : !plans || plans.length === 0 ? (
        currentStatus !== 'all' || draftSearch.trim() ? (
          <EmptyState
            icon={CalendarClockIcon}
            title="Không tìm thấy liệu trình phù hợp"
            description="Không có liệu trình nào khớp với bộ lọc hoặc từ khóa tìm kiếm của bạn."
            action={
              <Button variant="outline" onClick={handleClearFilters}>
                Xem tất cả liệu trình
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={SparklesIcon}
            title="Bạn chưa có liệu trình chăm sóc nào"
            description="Hãy trải nghiệm các gói liệu trình chăm sóc da chuyên sâu tại Như Nguyệt Spa để có làn da khỏe đẹp."
            action={
              <Button asChild>
                <Link to="/packages">Khám phá gói dịch vụ</Link>
              </Button>
            }
          />
        )
      ) : filteredPlans.length === 0 ? (
        <EmptyState
          icon={CalendarClockIcon}
          title="Không tìm thấy liệu trình phù hợp"
          description={`Không tìm thấy kết quả nào cho "${draftSearch.trim()}".`}
          action={
            <Button variant="outline" onClick={handleClearFilters}>
              Đặt lại tìm kiếm
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredPlans.map((plan) => (
            <TreatmentPlanCard key={plan.id} plan={plan} />
          ))}
        </div>
      )}
    </AccountPage>
  );
}
