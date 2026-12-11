import type { UserRole, UserStatus } from '@spa/shared-types';
import { DataTableToolbar } from '@/components/shared/DataTable';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { roleLabels } from '@/features/auth/navigation';
import { userStatusBadge, userStatuses } from '../../userStatus';

const roles: readonly UserRole[] = ['customer', 'staff', 'owner'];

/** Search (debounced), role and status of SCR-W40; every change goes back to page 1. */
export function UserFilterToolbar({
  search,
  onSearchChange,
  role,
  onRoleChange,
  status,
  onStatusChange,
  hasFilters,
  onReset,
  onRefresh,
  isRefreshing = false,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  role: UserRole | '';
  onRoleChange: (value: UserRole | '') => void;
  status: UserStatus | '';
  onStatusChange: (value: UserStatus | '') => void;
  hasFilters: boolean;
  onReset: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}) {
  const activeFilterCount = [Boolean(search), Boolean(role), Boolean(status)].filter(
    Boolean,
  ).length;

  return (
    <DataTableToolbar
      search={{
        value: search,
        onChange: onSearchChange,
        ariaLabel: 'Tìm theo họ tên, email hoặc số điện thoại',
        placeholder: 'Tìm theo họ tên, email hoặc số điện thoại',
        className: 'w-full sm:w-80 sm:max-w-none sm:flex-initial',
      }}
      filters={
        <>
          <Select
            value={role || 'all'}
            onValueChange={(value) => onRoleChange(roles.find((item) => item === value) ?? '')}
          >
            <SelectTrigger aria-label="Lọc theo vai trò" className="h-9 text-sm sm:w-44">
              <SelectValue placeholder="Tất cả vai trò" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả vai trò</SelectItem>
              {roles.map((item) => (
                <SelectItem key={item} value={item}>
                  {roleLabels[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={status || 'all'}
            onValueChange={(value) =>
              onStatusChange(userStatuses.find((item) => item === value) ?? '')
            }
          >
            <SelectTrigger aria-label="Lọc theo trạng thái" className="h-9 text-sm sm:w-48">
              <SelectValue placeholder="Tất cả trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              {userStatuses.map((item) => (
                <SelectItem key={item} value={item}>
                  {userStatusBadge(item).label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
