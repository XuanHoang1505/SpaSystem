import { useMemo } from 'react';
import { AlertCircleIcon } from 'lucide-react';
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
import { appointmentStatusBadge } from '@/features/bookings/appointmentStatus';
import { addDays, vietnamNow } from '@/lib/formatting/vietnamTime';
import { assignedStatuses, type AssignedFiltersState } from './useAssignedFilters';

export interface AssignedAppointmentsFiltersProps {
  filters: AssignedFiltersState;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

/** Date range and status of SCR-W26 using the shared DataTableToolbar; range is checked before any call. */
export function AssignedAppointmentsFilters({
  filters,
  onRefresh,
  isRefreshing = false,
}: AssignedAppointmentsFiltersProps) {
  const presets = useMemo<readonly DataTableDateRangePreset[]>(() => {
    const today = vietnamNow().date;
    return [
      { id: 'today', label: 'Hôm nay', fromDate: today, toDate: today },
      { id: 'next7', label: '7 ngày tới', fromDate: today, toDate: addDays(today, 6) },
      { id: 'next30', label: '30 ngày tới', fromDate: today, toDate: addDays(today, 29) },
      { id: 'last30', label: '30 ngày qua', fromDate: addDays(today, -29), toDate: today },
    ];
  }, []);

  const rangeError = filters.errors.from ?? filters.errors.to;
  const activeFilterCount = filters.isCustom ? 1 : 0;

  return (
    <DataTableToolbar
      filters={
        <>
          <DataTableDateRangeFilter
            fromDate={filters.from}
            toDate={filters.to}
            onChange={({ fromDate, toDate }) => filters.setRange(fromDate, toDate)}
            presets={presets}
            clearable={false}
            invalid={Boolean(rangeError)}
            errorMessage={rangeError ?? null}
            fromInputId="assigned-from-date"
            toInputId="assigned-to-date"
            ariaLabel="Chọn khoảng ngày lọc lịch hẹn được phân công"
          />

          <Select
            value={filters.status ?? 'all'}
            onValueChange={(value) =>
              filters.setStatus(assignedStatuses.find((status) => status === value))
            }
          >
            <SelectTrigger
              id="assigned-status"
              aria-label="Lọc theo trạng thái"
              className="h-9 w-44 text-sm"
            >
              <SelectValue placeholder="Tất cả trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              {assignedStatuses.map((status) => (
                <SelectItem key={status} value={status}>
                  {appointmentStatusBadge(status).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
      hasFilters={filters.isCustom}
      activeFilterCount={activeFilterCount}
      onReset={filters.reset}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      validationMessage={
        rangeError && (
          <p
            id="assigned-date-error"
            role="alert"
            className="flex items-center gap-1.5 text-xs text-destructive"
          >
            <AlertCircleIcon className="size-3.5" aria-hidden="true" />
            {rangeError}
          </p>
        )
      }
    />
  );
}
