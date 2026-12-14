import { useMemo } from 'react';
import { AlertCircleIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import {
  DataTableDateRangeFilter,
  DataTableToolbar,
  type DataTableDateRangePreset,
} from '@/components/shared/DataTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { addDays, vietnamNow } from '@/lib/formatting/vietnamTime';
import { cn } from '@/lib/utils';
import { appointmentStatusBadge, appointmentStatuses } from '../../appointmentStatus';
import { useWorkingStaff } from '../../hooks/owner/useWorkingStaff';
import type { OwnerAppointmentFiltersState } from './useOwnerAppointmentFilters';

export interface OwnerAppointmentFiltersProps {
  filters: OwnerAppointmentFiltersState;
  today?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function OwnerAppointmentFilters({
  filters,
  today,
  onRefresh,
  isRefreshing = false,
}: OwnerAppointmentFiltersProps) {
  const todayDate = today ?? vietnamNow().date;
  const staffQuery = useWorkingStaff();

  const presets = useMemo<readonly DataTableDateRangePreset[]>(
    () => [
      { id: 'today', label: 'Hôm nay', fromDate: todayDate, toDate: todayDate },
      { id: 'next7', label: '7 ngày tới', fromDate: todayDate, toDate: addDays(todayDate, 6) },
      { id: 'next30', label: '30 ngày tới', fromDate: todayDate, toDate: addDays(todayDate, 29) },
    ],
    [todayDate],
  );

  const defaultToDate = addDays(todayDate, 6);
  const dateChanged =
    filters.view === 'list'
      ? filters.fromDate !== todayDate || filters.toDate !== defaultToDate
      : filters.date !== todayDate;
  const activeFilterCount = [
    Boolean(filters.search),
    dateChanged,
    Boolean(filters.staffMemberId),
    Boolean(filters.status),
  ].filter(Boolean).length;

  const dateControl =
    filters.view === 'list' ? (
      <DataTableDateRangeFilter
        fromDate={filters.fromDate}
        toDate={filters.toDate}
        onChange={({ fromDate, toDate }) => filters.setRange(fromDate, toDate)}
        presets={presets}
        clearable={false}
        invalid={Boolean(filters.rangeError)}
        errorMessage={filters.rangeError}
        fromInputId="owner-filter-from-date"
        toInputId="owner-filter-to-date"
        ariaLabel="Chọn khoảng ngày lọc lịch hẹn"
      />
    ) : (
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="inline-flex items-center rounded-md border bg-background">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Hôm trước"
            onClick={() => filters.setDate(addDays(filters.date, -1))}
            className="h-9 rounded-none rounded-l-md border-r"
          >
            <ChevronLeftIcon className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => filters.setDate(todayDate)}
            className={cn(
              'h-9 rounded-none px-2.5 text-xs font-medium',
              filters.date === todayDate && 'bg-primary/10 text-primary',
            )}
          >
            Hôm nay
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Hôm sau"
            onClick={() => filters.setDate(addDays(filters.date, 1))}
            className="h-9 rounded-none rounded-r-md border-l"
          >
            <ChevronRightIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>
        <Input
          aria-label="Chọn ngày xem lịch"
          type="date"
          value={filters.date}
          onChange={(e) => filters.setDate(e.target.value)}
          className="h-9 w-36 text-sm"
        />
      </div>
    );

  return (
    <DataTableToolbar
      search={{
        value: filters.search,
        onChange: filters.setSearch,
        ariaLabel: 'Tìm theo tên hoặc số điện thoại khách',
        placeholder: 'Tìm tên hoặc SĐT khách…',
        className: 'w-full sm:w-auto sm:min-w-[200px] sm:max-w-[240px]',
      }}
      filters={
        <>
          {dateControl}

          <Select
            value={filters.staffMemberId ?? 'all'}
            onValueChange={(val) => filters.setStaff(val === 'all' ? null : val)}
            disabled={staffQuery.isError}
          >
            <SelectTrigger
              aria-label="Lọc theo nhân viên"
              className="h-9 min-w-[140px] flex-1 text-sm sm:w-44 sm:flex-none"
            >
              <SelectValue placeholder="Tất cả nhân viên" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả nhân viên</SelectItem>
              {staffQuery.data?.items.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filters.status ?? 'all'}
            onValueChange={(val) =>
              filters.setStatus(
                val === 'all' ? null : (val as (typeof appointmentStatuses)[number]),
              )
            }
          >
            <SelectTrigger
              aria-label="Lọc theo trạng thái"
              className="h-9 min-w-[140px] flex-1 text-sm sm:w-44 sm:flex-none"
            >
              <SelectValue placeholder="Tất cả trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              {appointmentStatuses.map((st) => (
                <SelectItem key={st} value={st}>
                  {appointmentStatusBadge(st).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
      hasFilters={filters.hasFilters}
      activeFilterCount={activeFilterCount}
      onReset={filters.reset}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      validationMessage={
        filters.view === 'list' &&
        filters.rangeError && (
          <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
            <AlertCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{filters.rangeError}</span>
          </p>
        )
      }
    />
  );
}
