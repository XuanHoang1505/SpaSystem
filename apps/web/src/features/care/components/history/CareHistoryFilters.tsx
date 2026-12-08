import { useMemo } from 'react';
import { AlertCircleIcon } from 'lucide-react';
import {
  DataTableDateRangeFilter,
  DataTableToolbar,
  type DataTableDateRangePreset,
} from '@/components/shared/DataTable';
import { addDays, vietnamNow } from '@/lib/formatting/vietnamTime';
import type { CareHistoryFiltersState } from './useCareHistoryFilters';

const SEARCH_MAX = 200;

export interface CareHistoryFiltersProps {
  filters: CareHistoryFiltersState;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

/** Search (debounced 300 ms) and optional date range using the shared DataTableToolbar. */
export function CareHistoryFilters({
  filters,
  onRefresh,
  isRefreshing = false,
}: CareHistoryFiltersProps) {
  const { table, fromDate, toDate, rangeError } = filters;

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

  const activeFilterCount = [Boolean(table.search), Boolean(fromDate || toDate)].filter(
    Boolean,
  ).length;

  return (
    <DataTableToolbar
      search={{
        value: table.search,
        onChange: table.setSearch,
        ariaLabel: 'Tìm theo tên hoặc số điện thoại khách',
        placeholder: 'Tìm tên hoặc SĐT khách…',
        maxLength: SEARCH_MAX,
        className: 'w-full sm:w-64 sm:flex-initial',
      }}
      filters={
        <DataTableDateRangeFilter
          fromDate={fromDate}
          toDate={toDate}
          onChange={({ fromDate: nextFrom, toDate: nextTo }) =>
            table.setFilters({ fromDate: nextFrom || null, toDate: nextTo || null })
          }
          presets={presets}
          placeholder="Khoảng ngày"
          invalid={Boolean(rangeError)}
          errorMessage={rangeError ?? null}
          fromInputId="care-history-from"
          toInputId="care-history-to"
          ariaLabel="Chọn khoảng ngày chăm sóc"
        />
      }
      hasFilters={table.hasFilters}
      activeFilterCount={activeFilterCount}
      onReset={table.resetFilters}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      validationMessage={
        rangeError && (
          <p
            id="care-history-to-error"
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
