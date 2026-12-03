import { FolderTreeIcon, PlusIcon } from 'lucide-react';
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
import { useServiceCategories } from '../../hooks/useServiceCategories';

export interface ServiceFilterToolbarProps {
  search: string;
  onSearchChange: (search: string) => void;
  categoryId: string;
  onCategoryIdChange: (categoryId: string) => void;
  status: CatalogStatus | '';
  onStatusChange: (status: CatalogStatus | '') => void;
  hasFilters: boolean;
  onReset: () => void;
  onOpenCreate: () => void;
  onOpenCategories: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function ServiceFilterToolbar({
  search,
  onSearchChange,
  categoryId,
  onCategoryIdChange,
  status,
  onStatusChange,
  hasFilters,
  onReset,
  onOpenCreate,
  onOpenCategories,
  onRefresh,
  isRefreshing = false,
}: ServiceFilterToolbarProps) {
  const categoriesQuery = useServiceCategories();
  const categories = categoriesQuery.data ?? [];
  const activeFilterCount = [Boolean(search), Boolean(categoryId), Boolean(status)].filter(
    Boolean,
  ).length;

  return (
    <DataTableToolbar
      search={{
        value: search,
        onChange: onSearchChange,
        ariaLabel: 'Tìm kiếm dịch vụ',
        placeholder: 'Tìm tên dịch vụ...',
      }}
      filters={
        <>
          <Select
            value={categoryId || 'all'}
            onValueChange={(val) => onCategoryIdChange(val === 'all' ? '' : val)}
          >
            <SelectTrigger
              className="h-9 max-w-[220px] min-w-[170px] text-sm"
              aria-label="Lọc theo danh mục"
            >
              <SelectValue placeholder="Tất cả danh mục" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả danh mục</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={status || 'all'}
            onValueChange={(val) => onStatusChange(val === 'all' ? '' : (val as CatalogStatus))}
          >
            <SelectTrigger
              className="h-9 w-[160px] text-sm"
              aria-label="Lọc theo trạng thái"
            >
              <SelectValue placeholder="Tất cả trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="on_sale">Đang bán</SelectItem>
              <SelectItem value="discontinued">Ngừng bán</SelectItem>
            </SelectContent>
          </Select>
        </>
      }
      hasFilters={hasFilters}
      activeFilterCount={activeFilterCount}
      onReset={onReset}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
      actions={
        <>
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenCategories}
            className="h-9 gap-1.5 text-sm"
          >
            <FolderTreeIcon className="size-4" />
            Danh mục dịch vụ
          </Button>
          <Button size="sm" onClick={onOpenCreate} className="h-9 gap-1.5 text-sm">
            <PlusIcon className="size-4" />
            Thêm dịch vụ
          </Button>
        </>
      }
    />
  );
}
