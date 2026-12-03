import { PlusIcon } from 'lucide-react';
import type { StaffStatusFilter } from '@spa/shared-types';
import { DataTableToolbar } from '@/components/shared/DataTable';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useServiceSearch } from '@/features/services/hooks/useServiceSearch';

export interface StaffFilterToolbarProps {
  search: string;
  onSearchChange: (search: string) => void;
  status: StaffStatusFilter | '';
  onStatusChange: (status: StaffStatusFilter | '') => void;
  spaServiceId: string;
  onSpaServiceIdChange: (spaServiceId: string) => void;
  onReset: () => void;
  onOpenCreate: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function StaffFilterToolbar({
  search,
  onSearchChange,
  status,
  onStatusChange,
  spaServiceId,
  onSpaServiceIdChange,
  onReset,
  onOpenCreate,
  onRefresh,
  isRefreshing = false,
}: StaffFilterToolbarProps) {
  const servicesQuery = useServiceSearch({ pageSize: 100 });
  const services = servicesQuery.data?.items ?? [];
  const activeFilterCount = [Boolean(search), Boolean(status), Boolean(spaServiceId)].filter(
    Boolean,
  ).length;
  const hasActiveFilters = activeFilterCount > 0;

  return (
    <DataTableToolbar
      search={{
        value: search,
        onChange: onSearchChange,
        ariaLabel: 'Tìm theo tên, email hoặc số điện thoại',
        placeholder: 'Tìm tên, email, số điện thoại...',
      }}
      filters={
        <>
          <Select
            value={status || 'all'}
            onValueChange={(val) =>
              onStatusChange(val === 'all' ? '' : (val as StaffStatusFilter))
            }
          >
            <SelectTrigger
              className="h-9 w-[160px] text-sm"
              aria-label="Lọc theo trạng thái làm việc"
            >
              <SelectValue placeholder="Trạng thái làm việc" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="working">Đang làm việc</SelectItem>
              <SelectItem value="resigned">Đã nghỉ việc</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={spaServiceId || 'all'}
            onValueChange={(val) => onSpaServiceIdChange(val === 'all' ? '' : val)}
          >
            <SelectTrigger
              className="h-9 max-w-[240px] min-w-[180px] text-sm"
              aria-label="Lọc theo dịch vụ"
            >
              <SelectValue placeholder="Tất cả dịch vụ" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả dịch vụ</SelectItem>
              {services.map((svc) => (
                <SelectItem key={svc.id} value={svc.id}>
                  {svc.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
      hasFilters={hasActiveFilters}
      activeFilterCount={activeFilterCount}
      onReset={onReset}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      actions={
        <Button onClick={onOpenCreate} className="h-9 gap-1.5 text-sm">
          <PlusIcon className="size-4" />
          Thêm nhân viên
        </Button>
      }
    />
  );
}
