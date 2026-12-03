import { PlusIcon } from 'lucide-react';
import type { CatalogStatus } from '@spa/shared-types';
import { DataTableToolbar } from '@/components/shared/DataTable';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface PackageFilterToolbarProps {
  search: string;
  onSearchChange: (search: string) => void;
  status: CatalogStatus | '';
  onStatusChange: (status: CatalogStatus | '') => void;
  hasFilters: boolean;
  onReset: () => void;
  onOpenCreate: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function PackageFilterToolbar({
  search,
  onSearchChange,
  status,
  onStatusChange,
  hasFilters,
  onReset,
  onOpenCreate,
  onRefresh,
  isRefreshing = false,
}: PackageFilterToolbarProps) {
  const activeFilterCount = [Boolean(search), Boolean(status)].filter(Boolean).length;

  return (
    <DataTableToolbar
      search={{
        value: search,
        onChange: onSearchChange,
        ariaLabel: 'Tìm kiếm gói dịch vụ',
        placeholder: 'Tìm tên gói dịch vụ...',
      }}
      filters={
        <Select
          value={status || 'all'}
          onValueChange={(val) => onStatusChange(val === 'all' ? '' : (val as CatalogStatus))}
        >
          <SelectTrigger className="h-9 w-[160px] text-sm" aria-label="Lọc theo trạng thái">
            <SelectValue placeholder="Tất cả trạng thái" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả trạng thái</SelectItem>
            <SelectItem value="on_sale">Đang bán</SelectItem>
            <SelectItem value="discontinued">Ngừng bán</SelectItem>
          </SelectContent>
        </Select>
      }
      hasFilters={hasFilters}
      activeFilterCount={activeFilterCount}
      onReset={onReset}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      actions={
        <Button size="sm" onClick={onOpenCreate} className="h-9 gap-1.5 text-sm">
          <PlusIcon className="size-4" />
          Tạo gói dịch vụ
        </Button>
      }
    />
  );
}
