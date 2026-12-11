import { useMemo } from 'react';
import { AlertCircleIcon } from 'lucide-react';
import type { OrderStatus } from '@spa/shared-types';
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
import { addDays, vietnamNow } from '@/lib/formatting/vietnamTime';
import { orderStatusBadge } from '../../orderStatus';
import { ORDER_STATUSES } from './ownerOrderParams';

const ALL = 'all';

export interface OrderFilterToolbarProps {
  search: string;
  onSearchChange: (search: string) => void;
  status: OrderStatus | '';
  onStatusChange: (status: OrderStatus | '') => void;
  fromDate: string;
  onFromDateChange: (date: string) => void;
  toDate: string;
  onToDateChange: (date: string) => void;
  onDateRangeChange?: (fromDate: string, toDate: string) => void;
  dateRangeInvalid: boolean;
  hasFilters: boolean;
  onReset: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

/** Search (debounced), status and creation-date range of the owner's order list. */
export function OrderFilterToolbar({
  search,
  onSearchChange,
  status,
  onStatusChange,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  onDateRangeChange,
  dateRangeInvalid,
  hasFilters,
  onReset,
  onRefresh,
  isRefreshing = false,
}: OrderFilterToolbarProps) {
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

  const activeFilterCount = [
    Boolean(search),
    Boolean(status),
    Boolean(fromDate || toDate),
  ].filter(Boolean).length;

  const handleDateChange = (next: { fromDate: string; toDate: string }) => {
    if (onDateRangeChange) {
      onDateRangeChange(next.fromDate, next.toDate);
      return;
    }
    if (next.fromDate !== fromDate) onFromDateChange(next.fromDate);
    if (next.toDate !== toDate) onToDateChange(next.toDate);
  };

  return (
    <DataTableToolbar
      search={{
        value: search,
        onChange: onSearchChange,
        ariaLabel: 'Tìm đơn hàng',
        placeholder: 'Tìm mã đơn, tên, SĐT hoặc email…',
        className: 'w-full sm:w-72 sm:flex-initial',
      }}
      filters={
        <>
          <Select
            value={status || ALL}
            onValueChange={(value) => onStatusChange(value === ALL ? '' : (value as OrderStatus))}
          >
            <SelectTrigger className="h-9 w-44 text-sm" aria-label="Lọc theo trạng thái">
              <SelectValue placeholder="Tất cả trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tất cả trạng thái</SelectItem>
              {ORDER_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {orderStatusBadge(value).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <DataTableDateRangeFilter
            fromDate={fromDate}
            toDate={toDate}
            onChange={handleDateChange}
            presets={presets}
            placeholder="Ngày tạo"
            invalid={dateRangeInvalid}
            errorMessage={
              dateRangeInvalid ? 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.' : null
            }
            fromInputId="orders-from-date"
            toInputId="orders-to-date"
            ariaLabel="Chọn khoảng ngày tạo đơn hàng"
          />
        </>
      }
      hasFilters={hasFilters}
      activeFilterCount={activeFilterCount}
      onReset={onReset}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      validationMessage={
        dateRangeInvalid && (
          <p id="orders-date-error" className="flex items-center gap-1.5 text-xs text-destructive">
            <AlertCircleIcon className="size-3.5" aria-hidden="true" />
            Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.
          </p>
        )
      }
    />
  );
}
