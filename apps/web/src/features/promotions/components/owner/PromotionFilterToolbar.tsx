import { useMemo } from 'react';
import { AlertCircleIcon, PlusIcon } from 'lucide-react';
import type { PromotionStatus } from '@spa/shared-types';
import {
  DataTableDateRangeFilter,
  DataTableToolbar,
  type DataTableDateRangePreset,
} from '@/components/shared/DataTable';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { addDays, vietnamNow } from '@/lib/formatting/vietnamTime';

export interface PromotionFilterToolbarProps {
  search?: string;
  onSearchChange?: (search: string) => void;
  status: PromotionStatus | '';
  onStatusChange: (status: PromotionStatus | '') => void;
  fromDate: string;
  onFromDateChange: (date: string) => void;
  toDate: string;
  onToDateChange: (date: string) => void;
  onDateRangeChange?: (fromDate: string, toDate: string) => void;
  hasFilters: boolean;
  onReset: () => void;
  onOpenCreate: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function PromotionFilterToolbar({
  search = '',
  onSearchChange,
  status,
  onStatusChange,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  onDateRangeChange,
  hasFilters,
  onReset,
  onOpenCreate,
  onRefresh,
  isRefreshing = false,
}: PromotionFilterToolbarProps) {
  const isDateRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);

  const presets = useMemo<readonly DataTableDateRangePreset[]>(() => {
    const today = vietnamNow().date;
    const monthStart = `${today.slice(0, 8)}01`;
    return [
      { id: 'today', label: 'Hôm nay', fromDate: today, toDate: today },
      { id: 'thisMonth', label: 'Tháng này', fromDate: monthStart, toDate: today },
      { id: 'next30', label: '30 ngày tới', fromDate: today, toDate: addDays(today, 29) },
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
      search={
        onSearchChange
          ? {
              value: search,
              onChange: onSearchChange,
              ariaLabel: 'Tìm kiếm khuyến mãi',
              placeholder: 'Tìm mã hoặc mô tả...',
              className: 'min-w-[180px]',
            }
          : undefined
      }
      filters={
        <>
          <Select
            value={status || 'all'}
            onValueChange={(val) => onStatusChange(val === 'all' ? '' : (val as PromotionStatus))}
          >
            <SelectTrigger className="h-9 w-[170px] text-sm" aria-label="Lọc theo trạng thái">
              <SelectValue placeholder="Tất cả trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="active">Đang áp dụng</SelectItem>
              <SelectItem value="stopped">Tạm dừng</SelectItem>
            </SelectContent>
          </Select>

          <DataTableDateRangeFilter
            fromDate={fromDate}
            toDate={toDate}
            onChange={handleDateChange}
            presets={presets}
            placeholder="Thời gian áp dụng"
            invalid={isDateRangeInvalid}
            errorMessage={
              isDateRangeInvalid ? 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.' : null
            }
            fromInputId="promotions-from-date"
            toInputId="promotions-to-date"
            ariaLabel="Chọn khoảng ngày áp dụng khuyến mãi"
          />
        </>
      }
      hasFilters={hasFilters}
      activeFilterCount={activeFilterCount}
      onReset={onReset}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      actions={
        <Button onClick={onOpenCreate} className="h-9 gap-1.5 text-sm">
          <PlusIcon className="size-4" />
          <span>Tạo khuyến mãi</span>
        </Button>
      }
      validationMessage={
        isDateRangeInvalid && (
          <div className="flex items-center gap-1.5 text-xs text-destructive">
            <AlertCircleIcon className="size-3.5" aria-hidden="true" />
            <span>Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.</span>
          </div>
        )
      }
    />
  );
}
