import { useMemo } from 'react';
import { AlertCircleIcon } from 'lucide-react';
import type { AppointmentStatus } from '@spa/shared-types';
import {
  DataTableDateRangeFilter,
  DataTableToolbar,
  type DataTableDateRangePreset,
} from '@/components/shared/DataTable';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useServiceSearch } from '@/features/services/hooks/useServiceSearch';
import { addDays, vietnamNow } from '@/lib/formatting/vietnamTime';

export interface ServiceHistoryFilters {
  fromDate?: string;
  toDate?: string;
  spaServiceId?: string;
  status?: AppointmentStatus;
}

export interface ServiceHistoryFilterToolbarProps {
  filters: ServiceHistoryFilters;
  onChange: (filters: ServiceHistoryFilters) => void;
  onReset: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function ServiceHistoryFilterToolbar({
  filters,
  onChange,
  onReset,
  onRefresh,
  isRefreshing = false,
}: ServiceHistoryFilterToolbarProps) {
  const { data: serviceCatalog } = useServiceSearch({ pageSize: 100 });

  const presets = useMemo<readonly DataTableDateRangePreset[]>(() => {
    const today = vietnamNow().date;
    const yearStart = `${today.slice(0, 4)}-01-01`;
    return [
      { id: 'today', label: 'Hôm nay', fromDate: today, toDate: today },
      { id: 'last30', label: '30 ngày qua', fromDate: addDays(today, -29), toDate: today },
      { id: 'last90', label: '90 ngày qua', fromDate: addDays(today, -89), toDate: today },
      { id: 'thisYear', label: 'Năm nay', fromDate: yearStart, toDate: today },
    ];
  }, []);

  const isDateRangeInvalid = Boolean(
    filters.fromDate && filters.toDate && filters.fromDate > filters.toDate,
  );

  const activeFilterCount = [
    Boolean(filters.fromDate || filters.toDate),
    Boolean(filters.spaServiceId),
    Boolean(filters.status),
  ].filter(Boolean).length;

  return (
    <DataTableToolbar
      filters={
        <>
          <DataTableDateRangeFilter
            fromDate={filters.fromDate ?? ''}
            toDate={filters.toDate ?? ''}
            onChange={({ fromDate, toDate }) =>
              onChange({
                ...filters,
                fromDate: fromDate || undefined,
                toDate: toDate || undefined,
              })
            }
            presets={presets}
            placeholder="Khoảng ngày"
            invalid={isDateRangeInvalid}
            errorMessage={
              isDateRangeInvalid ? 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.' : null
            }
            fromInputId="service-history-from-date"
            toInputId="service-history-to-date"
            ariaLabel="Chọn khoảng ngày sử dụng dịch vụ"
          />

          <Select
            value={filters.spaServiceId ?? 'all'}
            onValueChange={(value) =>
              onChange({
                ...filters,
                spaServiceId: value === 'all' ? undefined : value,
              })
            }
          >
            <SelectTrigger
              aria-label="Lọc theo dịch vụ"
              className="h-9 max-w-[240px] min-w-[180px] text-sm"
            >
              <SelectValue placeholder="Tất cả dịch vụ" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả dịch vụ</SelectItem>
              {serviceCatalog?.items.map((svc) => (
                <SelectItem key={svc.id} value={svc.id}>
                  {svc.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.status ?? 'all'}
            onValueChange={(value) =>
              onChange({
                ...filters,
                status: value === 'all' ? undefined : (value as AppointmentStatus),
              })
            }
          >
            <SelectTrigger aria-label="Lọc theo trạng thái" className="h-9 w-44 text-sm">
              <SelectValue placeholder="Tất cả trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="completed">Đã hoàn thành</SelectItem>
              <SelectItem value="no_show">Không đến</SelectItem>
            </SelectContent>
          </Select>
        </>
      }
      hasFilters={activeFilterCount > 0}
      activeFilterCount={activeFilterCount}
      onReset={onReset}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      validationMessage={
        isDateRangeInvalid && (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-destructive">
            <AlertCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.</span>
          </p>
        )
      }
    />
  );
}
