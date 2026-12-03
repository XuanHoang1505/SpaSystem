import type { TreatmentPlanStatus } from '@spa/shared-types';
import { DataTableToolbar } from '@/components/shared/DataTable';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useStaffList } from '@/features/staff';

export interface TreatmentFilterToolbarProps {
  search: string;
  onSearchChange: (search: string) => void;
  status: TreatmentPlanStatus | '';
  onStatusChange: (status: TreatmentPlanStatus | '') => void;
  staffId: string;
  onStaffIdChange: (staffId: string) => void;
  hasFilters: boolean;
  onReset: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function TreatmentFilterToolbar({
  search,
  onSearchChange,
  status,
  onStatusChange,
  staffId,
  onStaffIdChange,
  hasFilters,
  onReset,
  onRefresh,
  isRefreshing = false,
}: TreatmentFilterToolbarProps) {
  const staffQuery = useStaffList({ status: 'working' });
  const workingStaff = staffQuery.data?.items ?? [];
  const activeFilterCount = [Boolean(search), Boolean(status), Boolean(staffId)].filter(
    Boolean,
  ).length;

  return (
    <DataTableToolbar
      search={{
        value: search,
        onChange: onSearchChange,
        ariaLabel: 'Tìm kiếm liệu trình',
        placeholder: 'Tìm theo tên khách, SĐT, gói...',
      }}
      filters={
        <>
          <div className="w-[180px]">
            <Select
              value={status || 'all'}
              onValueChange={(val) =>
                onStatusChange(val === 'all' ? '' : (val as TreatmentPlanStatus))
              }
            >
              <SelectTrigger className="h-9 text-sm" aria-label="Lọc theo trạng thái">
                <SelectValue placeholder="Tất cả trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả trạng thái</SelectItem>
                <SelectItem value="not_started">Chưa bắt đầu</SelectItem>
                <SelectItem value="in_progress">Đang thực hiện</SelectItem>
                <SelectItem value="paused">Tạm dừng</SelectItem>
                <SelectItem value="completed">Đã hoàn thành</SelectItem>
                <SelectItem value="cancelled">Đã hủy</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-[200px]">
            <Select
              value={staffId || 'all'}
              onValueChange={(val) => onStaffIdChange(val === 'all' ? '' : val)}
            >
              <SelectTrigger className="h-9 text-sm" aria-label="Lọc theo nhân viên phụ trách">
                <SelectValue placeholder="Tất cả nhân viên" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả nhân viên</SelectItem>
                {workingStaff.map((staff) => (
                  <SelectItem key={staff.id} value={staff.id}>
                    {staff.fullName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      }
      hasFilters={hasFilters}
      activeFilterCount={activeFilterCount}
      onReset={onReset}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
    />
  );
}
