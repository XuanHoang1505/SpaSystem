import { useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ImagePlusIcon, UploadCloudIcon, XIcon } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { ApiClientError, careProductErrorCodes, errorCodeOf } from '@spa/api-client';
import type { CareProductDto } from '@spa/shared-types';
import { FormField } from '@/components/shared/FormField/FormField';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { careProductCategoryOptions, careProductPolicies } from '../constants';
import {
  useCreateCareProduct,
  useDeleteCareProductImage,
  useUpdateCareProduct,
  useUploadCareProductImage,
} from '../hooks/useCareProductMutations';
import { careProductFormSchema, type CareProductFormValues } from '../schemas';

export interface CareProductFormDialogProps {
  product: CareProductDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CareProductFormDialog({ product, open, onOpenChange }: CareProductFormDialogProps) {
  const isEditing = product !== null;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const createMutation = useCreateCareProduct();
  const updateMutation = useUpdateCareProduct();
  const uploadImageMutation = useUploadCareProductImage();
  const deleteImageMutation = useDeleteCareProductImage();

  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    uploadImageMutation.isPending ||
    deleteImageMutation.isPending;

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const form = useForm<CareProductFormValues>({
    resolver: zodResolver(careProductFormSchema),
    defaultValues: {
      name: '',
      brand: '',
      category: 'cleanser',
      description: '',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl(null);
      setRemoveExistingImage(false);
      setImageError(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setSelectedFile(null);
    setRemoveExistingImage(false);
    setImageError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (product) {
      form.reset({
        name: product.name,
        brand: product.brand ?? '',
        category: product.category,
        description: product.description ?? '',
        isActive: product.isActive,
      });
    } else {
      form.reset({
        name: '',
        brand: '',
        category: 'cleanser',
        description: '',
        isActive: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product, form]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      !careProductPolicies.allowedImageMimeTypes.includes(
        file.type as (typeof careProductPolicies.allowedImageMimeTypes)[number],
      )
    ) {
      setImageError('Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.');
      return;
    }

    if (file.size > careProductPolicies.maxImageSizeBytes) {
      setImageError('Ảnh vượt quá 5 MB.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setRemoveExistingImage(false);
  };

  const handleClearImage = () => {
    setImageError(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (product?.imageUrl) {
      setRemoveExistingImage(true);
    }
  };

  const displayImageUrl = previewUrl || (!removeExistingImage ? product?.imageUrl : null) || null;

  const onSubmit = async (values: CareProductFormValues) => {
    const payload = {
      name: values.name.trim(),
      brand: values.brand?.trim() ? values.brand.trim() : null,
      category: values.category,
      description: values.description?.trim() ? values.description.trim() : null,
    };

    let savedId: string;
    try {
      if (isEditing && product) {
        const updated = await updateMutation.mutateAsync({
          id: product.id,
          body: { ...payload, isActive: values.isActive },
        });
        savedId = updated.id;
      } else {
        const created = await createMutation.mutateAsync(payload);
        savedId = created.id;
      }
    } catch (err: unknown) {
      const code = errorCodeOf(err);
      if (code === careProductErrorCodes.exists) {
        form.setError('name', { message: 'Tên sản phẩm đã tồn tại.' });
        return;
      }
      if (code === careProductErrorCodes.notFound) {
        toast.error('Sản phẩm không còn tồn tại.');
        onOpenChange(false);
        return;
      }
      if (err instanceof ApiClientError) {
        for (const detail of err.errors) {
          const field = detail.field?.toLowerCase();
          if (
            field === 'name' ||
            field === 'brand' ||
            field === 'category' ||
            field === 'description'
          ) {
            form.setError(field, { message: detail.message });
          }
        }
        toast.error(err.message);
      } else {
        toast.error('Không thể lưu sản phẩm lúc này.');
      }
      return;
    }

    // Handle optional image upload or removal after saving product record.
    try {
      if (selectedFile) {
        await uploadImageMutation.mutateAsync({ id: savedId, file: selectedFile });
      } else if (isEditing && removeExistingImage && product?.imageUrl) {
        await deleteImageMutation.mutateAsync(savedId);
      }
      toast.success(isEditing ? `Đã cập nhật "${payload.name}".` : `Đã thêm "${payload.name}".`);
    } catch (err: unknown) {
      toast.warning(
        isEditing
          ? `Đã cập nhật "${payload.name}", nhưng chưa cập nhật được ảnh.`
          : `Đã thêm "${payload.name}", nhưng chưa tải được ảnh (${err instanceof ApiClientError ? err.message : 'lỗi lưu trữ'}).`,
      );
    }

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg gap-0 p-0">
        <DialogHeader className="border-b px-6 py-4 text-center sm:text-center">
          <DialogTitle className="text-xl font-semibold">
            {isEditing ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {isEditing ? 'Chỉnh sửa thông tin sản phẩm chăm sóc' : 'Tạo sản phẩm chăm sóc mới'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col">
          <div className="max-h-[75vh] space-y-4 overflow-y-auto px-6 py-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              {/* Compact square image picker */}
              <div className="flex flex-col items-center gap-1.5 sm:items-start">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  disabled={isPending}
                  aria-label="Chọn ảnh sản phẩm"
                  className="sr-only"
                />
                <div className="relative">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => fileInputRef.current?.click()}
                    className="group relative flex size-28 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed bg-muted/20 transition-colors hover:border-primary/60 hover:bg-muted/35"
                    aria-label={displayImageUrl ? 'Đổi ảnh sản phẩm' : 'Chọn ảnh sản phẩm'}
                  >
                    {displayImageUrl ? (
                      <>
                        <img
                          src={displayImageUrl}
                          alt={form.watch('name') || 'Ảnh sản phẩm'}
                          className="size-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                          <UploadCloudIcon className="size-5 text-white" aria-hidden="true" />
                        </span>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-1 px-2 text-center text-muted-foreground">
                        <ImagePlusIcon className="size-5 text-primary" aria-hidden="true" />
                        <span className="text-[11px] font-medium text-foreground">Chọn ảnh</span>
                      </div>
                    )}
                  </button>

                  {displayImageUrl && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleClearImage}
                      aria-label="Xóa ảnh đã chọn"
                      className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-xs transition-colors hover:text-destructive"
                    >
                      <XIcon className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {imageError ? (
                  <p className="max-w-28 text-center text-[11px] text-destructive sm:text-left">
                    {imageError}
                  </p>
                ) : (
                  <p className="text-[11px] text-muted-foreground">JPG/PNG/WebP ≤ 5 MB</p>
                )}
              </div>

              {/* Primary fields next to thumbnail */}
              <div className="min-w-0 flex-1 space-y-3.5">
                <FormField
                  label="Tên sản phẩm"
                  required
                  error={form.formState.errors.name?.message}
                >
                  <Input
                    placeholder="VD: Sữa rửa mặt dịu nhẹ Effaclar"
                    maxLength={150}
                    disabled={isPending}
                    {...form.register('name')}
                  />
                </FormField>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Thương hiệu" error={form.formState.errors.brand?.message}>
                    <Input
                      placeholder="VD: La Roche-Posay"
                      maxLength={100}
                      disabled={isPending}
                      {...form.register('brand')}
                    />
                  </FormField>

                  <FormField
                    label="Loại sản phẩm"
                    required
                    error={form.formState.errors.category?.message}
                  >
                    <Select
                      value={form.watch('category')}
                      onValueChange={(val) =>
                        form.setValue('category', val as CareProductFormValues['category'], {
                          shouldValidate: true,
                        })
                      }
                      disabled={isPending}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Chọn loại" />
                      </SelectTrigger>
                      <SelectContent>
                        {careProductCategoryOptions.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                </div>
              </div>
            </div>

            <FormField label="Mô tả" error={form.formState.errors.description?.message}>
              <Textarea
                placeholder="Công dụng hoặc lưu ý ngắn..."
                rows={3}
                maxLength={1000}
                disabled={isPending}
                {...form.register('description')}
              />
            </FormField>

            {isEditing && (
              <label
                htmlFor="care-product-active"
                className="flex cursor-pointer items-center justify-between rounded-lg border bg-muted/20 px-3.5 py-2.5"
              >
                <Label htmlFor="care-product-active" className="cursor-pointer text-sm font-medium">
                  Đang sử dụng
                </Label>
                <Checkbox
                  id="care-product-active"
                  checked={form.watch('isActive')}
                  onCheckedChange={(checked) => form.setValue('isActive', checked === true)}
                  disabled={isPending}
                />
              </label>
            )}
          </div>

          <DialogFooter className="flex-row justify-end gap-2 border-t px-6 py-3.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Thêm sản phẩm'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
