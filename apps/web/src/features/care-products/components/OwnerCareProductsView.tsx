import { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheetIcon,
  FlaskConicalIcon,
  ImageIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  Trash2Icon,
} from 'lucide-react';
import { toast } from 'sonner';
import { ApiClientError, careProductErrorCodes, errorCodeOf } from '@spa/api-client';
import type {
  CareProductCategory,
  CareProductDto,
  CareProductListParams,
  CareProductStatusFilter,
} from '@spa/shared-types';
import {
  DataTable,
  DataTableToolbar,
  useTableSearchParams,
  type DataTableColumn,
  type DataTableRowAction,
} from '@/components/shared/DataTable';
import { EmptyState } from '@/components/shared/EmptyState/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge/StatusBadge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  careProductCategoryLabels,
  careProductCategoryOptions,
  careProductStatusOptions,
} from '../constants';
import { useDeleteCareProduct, useUpdateCareProduct } from '../hooks/useCareProductMutations';
import { useCareProductsList } from '../hooks/useCareProducts';
import { CareProductFormDialog } from './CareProductFormDialog';
import { CareProductImageDialog } from './CareProductImageDialog';
import { CareProductImportDialog } from './CareProductImportDialog';

export function OwnerCareProductsView() {
  const {
    pageNumber,
    pageSize,
    search,
    setSearch,
    setPage,
    setPageSize,
    getFilter,
    setFilter,
    resetFilters,
    hasFilters,
  } = useTableSearchParams({ defaultPageSize: 10 });

  const category = (getFilter('category') as CareProductCategory) || '';
  const status = (getFilter('status') as CareProductStatusFilter) || '';

  const queryParams = useMemo<CareProductListParams>(
    () => ({
      pageNumber,
      pageSize,
      search: search || undefined,
      category: category || undefined,
      status: status || undefined,
    }),
    [pageNumber, pageSize, search, category, status],
  );

  const listQuery = useCareProductsList(queryParams);
  const updateMutation = useUpdateCareProduct();
  const deleteMutation = useDeleteCareProduct();

  useEffect(() => {
    if (listQuery.data && listQuery.data.totalPages > 0 && pageNumber > listQuery.data.totalPages) {
      setPage(listQuery.data.totalPages, { replace: true });
    }
  }, [listQuery.data, pageNumber, setPage]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<CareProductDto | null>(null);
  const [imageTarget, setImageTarget] = useState<CareProductDto | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CareProductDto | null>(null);

  const activeFilterCount = (category ? 1 : 0) + (status ? 1 : 0);

  const handleToggleActive = async (product: CareProductDto) => {
    try {
      await updateMutation.mutateAsync({
        id: product.id,
        body: {
          name: product.name,
          brand: product.brand,
          category: product.category,
          description: product.description,
          isActive: !product.isActive,
        },
      });
      toast.success(
        product.isActive
          ? `Đã chuyển "${product.name}" sang ngừng dùng.`
          : `Đã mở dùng lại "${product.name}".`,
      );
    } catch (err: unknown) {
      toast.error(
        err instanceof ApiClientError ? err.message : 'Không thể đổi trạng thái sản phẩm.',
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      toast.success(`Đã xóa sản phẩm "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err: unknown) {
      const code = errorCodeOf(err);
      if (code === careProductErrorCodes.inUse) {
        toast.error(
          'Sản phẩm đã được dùng trong lịch hẹn nên không thể xóa. Hãy chuyển sang Ngừng dùng.',
        );
        void listQuery.refetch();
      } else if (code === careProductErrorCodes.notFound) {
        toast.error('Sản phẩm không còn tồn tại.');
        void listQuery.refetch();
      } else {
        toast.error(err instanceof ApiClientError ? err.message : 'Không thể xóa sản phẩm.');
      }
      setDeleteTarget(null);
    }
  };

  const columns = useMemo<readonly DataTableColumn<CareProductDto>[]>(
    () => [
      {
        id: 'image',
        header: 'Ảnh',
        className: 'w-14',
        cell: (row) => (
          <div className="flex size-10 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
            {row.imageUrl ? (
              <img
                src={row.imageUrl}
                alt={row.name}
                className="size-full object-cover"
                loading="lazy"
              />
            ) : (
              <FlaskConicalIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            )}
          </div>
        ),
      },
      {
        id: 'name',
        header: 'Tên sản phẩm',
        hideable: false,
        cell: (row) => (
          <div className="max-w-xs min-w-0">
            <div className="truncate font-medium text-foreground">{row.name}</div>
            {row.description && (
              <div className="truncate text-xs text-muted-foreground">{row.description}</div>
            )}
          </div>
        ),
      },
      {
        id: 'brand',
        header: 'Thương hiệu',
        cell: (row) => <span className="text-muted-foreground">{row.brand || '—'}</span>,
      },
      {
        id: 'category',
        header: 'Loại sản phẩm',
        hideBelow: 'sm',
        cell: (row) => (
          <span className="text-sm">{careProductCategoryLabels[row.category] ?? row.category}</span>
        ),
      },
      {
        id: 'usageCount',
        header: 'Đã dùng',
        align: 'end',
        hideBelow: 'md',
        cell: (row) => (
          <span className="text-sm text-muted-foreground tabular-nums">{row.usageCount} buổi</span>
        ),
      },
      {
        id: 'isActive',
        header: 'Trạng thái',
        cell: (row) =>
          row.isActive ? (
            <StatusBadge label="Đang dùng" tone="success" />
          ) : (
            <StatusBadge label="Ngừng dùng" tone="neutral" />
          ),
      },
    ],
    [],
  );

  const empty = hasFilters ? (
    <EmptyState
      title="Không tìm thấy sản phẩm nào khớp bộ lọc"
      description="Thử xóa bộ lọc hoặc đổi từ khóa tìm kiếm."
      action={
        <Button variant="outline" onClick={() => resetFilters()}>
          Đặt lại bộ lọc
        </Button>
      }
    />
  ) : (
    <EmptyState
      title="Chưa có sản phẩm chăm sóc nào"
      description="Thêm sản phẩm đầu tiên hoặc nhập hàng loạt từ file Excel để kỹ thuật viên ghi nhận trong từng buổi chăm sóc."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <FileSpreadsheetIcon className="mr-1.5 size-4" aria-hidden="true" />
            Nhập Excel
          </Button>
          <Button
            onClick={() => {
              setEditingProduct(null);
              setFormOpen(true);
            }}
          >
            <PlusIcon className="mr-1.5 size-4" aria-hidden="true" />
            Thêm sản phẩm
          </Button>
        </div>
      }
    />
  );

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
      <PageHeader
        title="Sản phẩm chăm sóc"
        className="border-b pb-3"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => setImportOpen(true)}>
              <FileSpreadsheetIcon className="mr-1.5 size-4" aria-hidden="true" />
              Nhập Excel
            </Button>
            <Button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setFormOpen(true);
              }}
            >
              <PlusIcon className="mr-1.5 size-4" aria-hidden="true" />
              Thêm sản phẩm
            </Button>
          </div>
        }
      />

      <DataTable
        columns={columns}
        data={listQuery.data?.items}
        getRowId={(row) => row.id}
        caption="Danh mục sản phẩm chăm sóc"
        isLoading={listQuery.isLoading}
        isFetching={listQuery.isFetching}
        error={listQuery.isError ? 'Không tải được danh sách sản phẩm chăm sóc.' : null}
        onRetry={() => void listQuery.refetch()}
        empty={empty}
        stickyHeader
        columnSettings={{ storageKey: 'owner-care-products' }}
        toolbar={
          <DataTableToolbar
            search={{
              value: search,
              onChange: setSearch,
              placeholder: 'Tìm theo tên sản phẩm hoặc thương hiệu...',
              ariaLabel: 'Tìm sản phẩm chăm sóc',
            }}
            activeFilterCount={activeFilterCount}
            onReset={hasFilters ? () => resetFilters() : undefined}
            onRefresh={() => void listQuery.refetch()}
            isRefreshing={listQuery.isFetching}
            filters={
              <>
                <Select
                  value={category || 'all'}
                  onValueChange={(value) => setFilter('category', value === 'all' ? '' : value)}
                >
                  <SelectTrigger className="w-[175px]" aria-label="Lọc theo loại sản phẩm">
                    <SelectValue placeholder="Tất cả loại" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả loại</SelectItem>
                    {careProductCategoryOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={status || 'all'}
                  onValueChange={(value) => setFilter('status', value === 'all' ? '' : value)}
                >
                  <SelectTrigger className="w-[155px]" aria-label="Lọc theo trạng thái">
                    <SelectValue placeholder="Tất cả trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả trạng thái</SelectItem>
                    {careProductStatusOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            }
          />
        }
        page={
          listQuery.data
            ? {
                pageNumber: listQuery.data.pageNumber,
                pageSize: listQuery.data.pageSize,
                totalCount: listQuery.data.totalCount,
                totalPages: listQuery.data.totalPages,
              }
            : undefined
        }
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        onRowClick={(row) => {
          setEditingProduct(row);
          setFormOpen(true);
        }}
        rowActions={(row): readonly DataTableRowAction<CareProductDto>[] => {
          const actions: DataTableRowAction<CareProductDto>[] = [
            {
              label: 'Sửa thông tin',
              icon: PencilIcon,
              onSelect: (target) => {
                setEditingProduct(target);
                setFormOpen(true);
              },
            },
            {
              label: 'Đổi / xóa ảnh',
              icon: ImageIcon,
              onSelect: (target) => setImageTarget(target),
            },
            {
              label: row.isActive ? 'Ngừng dùng' : 'Dùng lại',
              icon: PowerIcon,
              onSelect: (target) => void handleToggleActive(target),
            },
          ];
          if (row.usageCount === 0) {
            actions.push({
              label: 'Xóa sản phẩm',
              icon: Trash2Icon,
              variant: 'destructive',
              onSelect: (target) => setDeleteTarget(target),
            });
          }
          return actions;
        }}
      />

      <CareProductFormDialog
        product={editingProduct}
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingProduct(null);
        }}
      />

      <CareProductImageDialog
        product={imageTarget}
        open={imageTarget !== null}
        onOpenChange={(open) => {
          if (!open) setImageTarget(null);
        }}
      />

      <CareProductImportDialog open={importOpen} onOpenChange={setImportOpen} />

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa sản phẩm chăm sóc?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn chắc chắn muốn xóa sản phẩm <strong>{deleteTarget?.name}</strong>? Thao tác này
              không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void handleConfirmDelete();
              }}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? 'Đang xóa...' : 'Xóa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
