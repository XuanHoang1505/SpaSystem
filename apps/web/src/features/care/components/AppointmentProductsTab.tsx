import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  FlaskConicalIcon,
  LockIcon,
  PlusIcon,
  SaveIcon,
  SearchIcon,
  Trash2Icon,
} from 'lucide-react';
import { toast } from 'sonner';
import { careProductsQueryKeys } from '@spa/api-client';
import type {
  AppointmentDetail,
  AppointmentProductItemDto,
  CareProductCategory,
  CareProductDto,
} from '@spa/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { EmptyState } from '@/components/shared/EmptyState/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState/ErrorState';
import { StatusBadge } from '@/components/shared/StatusBadge/StatusBadge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  careProductCategoryLabels,
  careProductCategoryOptions,
  careProductPolicies,
  useCareProductPicker,
} from '@/features/care-products';
import { formatLocalDate } from '@/lib/formatting/formatters';
import { careErrorKind, careErrorMessage } from '../errors';
import {
  useAppointmentProducts,
  useSaveAppointmentProducts,
} from '../hooks/useAppointmentProducts';

interface DraftProduct {
  careProductId: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  note: string;
  isProductActive: boolean;
}

function toDraft(item: AppointmentProductItemDto): DraftProduct {
  return {
    careProductId: item.careProductId,
    name: item.name,
    brand: item.brand,
    imageUrl: item.imageUrl,
    note: item.note ?? '',
    isProductActive: item.isProductActive,
  };
}

export function AppointmentProductsTab({ appointment }: { appointment: AppointmentDetail }) {
  const queryClient = useQueryClient();
  const query = useAppointmentProducts(appointment.id);
  const saveMutation = useSaveAppointmentProducts(appointment.id);

  const [draft, setDraft] = useState<DraftProduct[]>([]);
  const [dirty, setDirty] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCategory, setPickerCategory] = useState<CareProductCategory | ''>('');

  useEffect(() => {
    if (query.data && !dirty) {
      setDraft(query.data.items.map(toDraft));
    }
  }, [query.data, dirty]);

  const pickerQuery = useCareProductPicker(
    {
      search: pickerSearch.trim() || undefined,
      category: pickerCategory || undefined,
      pageNumber: 1,
      pageSize: 50,
    },
    pickerOpen,
  );

  const selectedIds = useMemo(() => new Set(draft.map((item) => item.careProductId)), [draft]);

  if (query.isLoading) {
    return (
      <div className="space-y-3" data-testid="appointment-products-skeleton">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    const kind = careErrorKind(query.error);
    return (
      <ErrorState
        title={
          kind === 'not_assigned'
            ? 'Bạn không có quyền xem sản phẩm của lịch này'
            : 'Không tải được danh sách sản phẩm đã dùng'
        }
        message={careErrorMessage(query.error)}
        onRetry={kind === 'not_assigned' ? undefined : () => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }

  const { canEdit, editDeadlineDate } = query.data;
  const maxItems = careProductPolicies.maxPerAppointment;
  const atLimit = draft.length >= maxItems;

  const handleAddProduct = (product: CareProductDto) => {
    if (selectedIds.has(product.id) || draft.length >= maxItems) return;
    setDraft((prev) => [
      ...prev,
      {
        careProductId: product.id,
        name: product.name,
        brand: product.brand,
        imageUrl: product.imageUrl,
        note: '',
        isProductActive: product.isActive,
      },
    ]);
    setDirty(true);
  };

  const handleRemove = (careProductId: string) => {
    setDraft((prev) => prev.filter((item) => item.careProductId !== careProductId));
    setDirty(true);
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= draft.length) return;
    setDraft((prev) => {
      const copy = [...prev];
      const current = copy[index];
      const swap = copy[nextIndex];
      if (!current || !swap) return prev;
      copy[index] = swap;
      copy[nextIndex] = current;
      return copy;
    });
    setDirty(true);
  };

  const handleNoteChange = (careProductId: string, note: string) => {
    setDraft((prev) =>
      prev.map((item) => (item.careProductId === careProductId ? { ...item, note } : item)),
    );
    setDirty(true);
  };

  const handleSave = async () => {
    try {
      await saveMutation.mutateAsync({
        products: draft.map((item) => ({
          careProductId: item.careProductId,
          note: item.note.trim() ? item.note.trim() : null,
        })),
      });
      setDirty(false);
      toast.success('Đã lưu sản phẩm dùng trong buổi chăm sóc.');
    } catch (err: unknown) {
      const kind = careErrorKind(err);
      if (kind === 'product_inactive') {
        toast.error(careErrorMessage(err) ?? 'Sản phẩm vừa ngừng dùng, không thể thêm mới.');
        void queryClient.invalidateQueries({ queryKey: careProductsQueryKeys.all });
      } else if (kind === 'products_too_early') {
        toast.error(careErrorMessage(err) ?? 'Chỉ ghi nhận sản phẩm từ ngày hẹn.');
        void query.refetch();
      } else if (kind === 'products_locked') {
        toast.error(careErrorMessage(err) ?? 'Đã quá hạn chỉnh sửa sản phẩm của buổi này.');
        setDirty(false);
        void query.refetch();
      } else if (kind === 'status_invalid') {
        toast.error(
          careErrorMessage(err) ?? 'Trạng thái lịch hẹn không cho phép ghi nhận sản phẩm.',
        );
        void query.refetch();
      } else {
        toast.error(careErrorMessage(err) ?? 'Không thể lưu danh sách sản phẩm. Vui lòng thử lại.');
      }
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-foreground">
            Sản phẩm dùng trong buổi ({draft.length}/{maxItems} sản phẩm)
          </h3>
          {editDeadlineDate && (
            <p className="text-xs text-muted-foreground">
              {canEdit
                ? `Có thể chỉnh sửa đến hết ngày ${formatLocalDate(editDeadlineDate)}.`
                : `Đã khóa chỉnh sửa sau ngày ${formatLocalDate(editDeadlineDate)}.`}
            </p>
          )}
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={atLimit || saveMutation.isPending}
              onClick={() => setPickerOpen(true)}
            >
              <PlusIcon className="mr-1.5 size-4" aria-hidden="true" />
              Thêm sản phẩm
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!dirty || saveMutation.isPending}
              onClick={() => void handleSave()}
            >
              <SaveIcon className="mr-1.5 size-4" aria-hidden="true" />
              {saveMutation.isPending ? 'Đang lưu...' : 'Lưu sản phẩm'}
            </Button>
          </div>
        )}
      </div>

      {!canEdit && (
        <Alert>
          <LockIcon className="size-4" aria-hidden="true" />
          <AlertDescription>
            {appointment.status === 'confirmed'
              ? 'Chưa tới ngày hẹn nên chưa thể ghi nhận sản phẩm.'
              : appointment.status === 'completed'
                ? 'Đã quá hạn chỉnh sửa sản phẩm cho buổi chăm sóc này (chế độ chỉ đọc).'
                : 'Trạng thái lịch hẹn hiện tại chỉ cho phép xem lại sản phẩm đã ghi.'}
          </AlertDescription>
        </Alert>
      )}

      {draft.length === 0 ? (
        <EmptyState
          title="Chưa ghi nhận sản phẩm nào cho buổi này"
          description={
            canEdit
              ? 'Bấm "Thêm sản phẩm" để chọn các sản phẩm chăm sóc đã sử dụng cho khách.'
              : 'Buổi chăm sóc này chưa có sản phẩm nào được ghi nhận.'
          }
          action={
            canEdit ? (
              <Button type="button" variant="outline" onClick={() => setPickerOpen(true)}>
                <PlusIcon className="mr-1.5 size-4" aria-hidden="true" />
                Thêm sản phẩm
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {draft.map((item, index) => (
            <li
              key={item.careProductId}
              className="flex flex-col gap-3 rounded-xl border bg-muted/15 p-3 sm:flex-row sm:items-start"
            >
              <div className="flex items-start gap-3 sm:min-w-0 sm:flex-1">
                <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="size-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <FlaskConicalIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      #{index + 1}
                    </span>
                    <span className="font-medium text-foreground">{item.name}</span>
                    {item.brand && (
                      <span className="text-xs text-muted-foreground">· {item.brand}</span>
                    )}
                    {!item.isProductActive && <StatusBadge label="Ngừng dùng" tone="neutral" />}
                  </div>

                  {canEdit ? (
                    <Input
                      value={item.note}
                      onChange={(e) => handleNoteChange(item.careProductId, e.target.value)}
                      placeholder="Ghi chú ngắn (ví dụ: vùng chữ T, đắp 15 phút)..."
                      maxLength={255}
                      disabled={saveMutation.isPending}
                      aria-label={`Ghi chú cho ${item.name}`}
                    />
                  ) : (
                    item.note && <p className="text-xs text-muted-foreground">{item.note}</p>
                  )}
                </div>
              </div>

              {canEdit && (
                <div className="flex shrink-0 items-center justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={index === 0 || saveMutation.isPending}
                    onClick={() => handleMove(index, -1)}
                    aria-label={`Đưa ${item.name} lên`}
                  >
                    <ArrowUpIcon className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={index === draft.length - 1 || saveMutation.isPending}
                    onClick={() => handleMove(index, 1)}
                    aria-label={`Đưa ${item.name} xuống`}
                  >
                    <ArrowDownIcon className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={saveMutation.isPending}
                    onClick={() => handleRemove(item.careProductId)}
                    aria-label={`Gỡ ${item.name}`}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2Icon className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Chọn sản phẩm chăm sóc</DialogTitle>
            <DialogDescription>
              Chỉ hiển thị các sản phẩm đang dùng tại spa. Đã chọn {draft.length}/{maxItems}.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Tìm tên sản phẩm hoặc thương hiệu..."
                className="pl-9"
              />
            </div>
            <Select
              value={pickerCategory || 'all'}
              onValueChange={(value) =>
                setPickerCategory(value === 'all' ? '' : (value as CareProductCategory))
              }
            >
              <SelectTrigger className="w-full sm:w-[165px]" aria-label="Lọc loại sản phẩm">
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
          </div>

          <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
            {pickerQuery.isLoading ? (
              <div className="space-y-2 py-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : pickerQuery.isError ? (
              <ErrorState
                title="Không tải được danh mục sản phẩm"
                onRetry={() => void pickerQuery.refetch()}
              />
            ) : !pickerQuery.data || pickerQuery.data.items.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Không có sản phẩm đang dùng nào khớp từ khóa.
              </p>
            ) : (
              pickerQuery.data.items.map((product) => {
                const alreadyAdded = selectedIds.has(product.id);
                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={alreadyAdded || atLimit}
                    onClick={() => handleAddProduct(product)}
                    className="flex w-full items-center gap-3 rounded-lg border bg-card p-2.5 text-left transition-colors hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/40">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="size-full object-cover"
                        />
                      ) : (
                        <FlaskConicalIcon
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{product.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {product.brand ? `${product.brand} · ` : ''}
                        {careProductCategoryLabels[product.category]}
                      </p>
                    </div>
                    {alreadyAdded ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                        <CheckIcon className="size-3.5" aria-hidden="true" />
                        Đã chọn
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-primary">+ Chọn</span>
                    )}
                  </button>
                );
              })
            )}
          </div>
          <div className="flex justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => setPickerOpen(false)}>
              Xong
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
