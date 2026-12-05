import { useEffect, useRef, useState } from 'react';
import { ImagePlusIcon, Trash2Icon, UploadCloudIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ApiClientError, careProductErrorCodes, errorCodeOf } from '@spa/api-client';
import type { CareProductDto } from '@spa/shared-types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { careProductPolicies } from '../constants';
import {
  useDeleteCareProductImage,
  useUploadCareProductImage,
} from '../hooks/useCareProductMutations';

export interface CareProductImageDialogProps {
  product: CareProductDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CareProductImageDialog({
  product,
  open,
  onOpenChange,
}: CareProductImageDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const uploadMutation = useUploadCareProductImage();
  const deleteMutation = useDeleteCareProductImage();
  const isPending = uploadMutation.isPending || deleteMutation.isPending;

  useEffect(() => {
    if (!open) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl(null);
      setErrorMessage(null);
    }
  }, [open, previewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (
      !careProductPolicies.allowedImageMimeTypes.includes(
        file.type as (typeof careProductPolicies.allowedImageMimeTypes)[number],
      )
    ) {
      setErrorMessage('Định dạng ảnh không được hỗ trợ. Vui lòng chọn file JPEG, PNG hoặc WebP.');
      return;
    }

    if (file.size > careProductPolicies.maxImageSizeBytes) {
      setErrorMessage('Dung lượng ảnh vượt quá giới hạn tối đa 5 MB.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUpload = async () => {
    if (!product || !selectedFile) return;
    setErrorMessage(null);

    try {
      await uploadMutation.mutateAsync({ id: product.id, file: selectedFile });
      toast.success(`Đã cập nhật ảnh cho sản phẩm "${product.name}".`);
      onOpenChange(false);
    } catch (err: unknown) {
      const code = errorCodeOf(err);
      if (code === careProductErrorCodes.fileTooLarge) {
        setErrorMessage('Dung lượng ảnh vượt quá giới hạn 5 MB.');
      } else if (code === careProductErrorCodes.fileTypeNotAllowed) {
        setErrorMessage('Chỉ chấp nhận định dạng JPEG, PNG hoặc WebP.');
      } else if (code === careProductErrorCodes.storageError) {
        setErrorMessage('Dịch vụ lưu trữ ảnh tạm thời gặp sự cố. Ảnh cũ vẫn được giữ nguyên.');
      } else if (code === careProductErrorCodes.notFound) {
        toast.error('Sản phẩm không còn tồn tại.');
        onOpenChange(false);
      } else if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Không thể tải ảnh lên lúc này. Vui lòng thử lại.');
      }
    }
  };

  const handleDelete = async () => {
    if (!product) return;
    setErrorMessage(null);

    try {
      await deleteMutation.mutateAsync(product.id);
      toast.success(`Đã xóa ảnh của sản phẩm "${product.name}".`);
      onOpenChange(false);
    } catch (err: unknown) {
      if (errorCodeOf(err) === careProductErrorCodes.notFound) {
        toast.error('Sản phẩm không còn tồn tại.');
        onOpenChange(false);
      } else if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Không thể xóa ảnh lúc này. Vui lòng thử lại.');
      }
    }
  };

  const currentDisplayUrl = previewUrl || product?.imageUrl || null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="text-center sm:text-center">
          <DialogTitle className="text-xl font-semibold">Ảnh sản phẩm</DialogTitle>
          <DialogDescription className="sr-only">
            {product?.name} · JPEG, PNG, WebP (≤ 5 MB)
          </DialogDescription>
        </DialogHeader>

        {errorMessage && (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-3">
          <input
            ref={fileInputRef}
            id="care-product-image-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            disabled={isPending}
            aria-label="Chọn file ảnh"
            className="sr-only"
          />

          <button
            type="button"
            disabled={isPending}
            onClick={() => fileInputRef.current?.click()}
            className="group relative flex aspect-square max-h-60 w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed bg-muted/20 transition-colors hover:border-primary/60 hover:bg-muted/30"
          >
            {currentDisplayUrl ? (
              <>
                <img
                  src={currentDisplayUrl}
                  alt={product?.name ?? 'Ảnh sản phẩm'}
                  className="size-full object-contain"
                />
                <span className="absolute inset-x-3 bottom-3 flex items-center justify-center gap-1.5 rounded-lg bg-background/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-xs backdrop-blur-xs">
                  <UploadCloudIcon className="size-3.5 text-primary" aria-hidden="true" />
                  Chọn ảnh khác
                </span>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
                <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <ImagePlusIcon className="size-5" aria-hidden="true" />
                </div>
                <span className="text-sm font-medium text-foreground">Chọn ảnh sản phẩm</span>
                <span className="text-xs">Tối đa 5 MB</span>
              </div>
            )}
          </button>
        </div>

        <DialogFooter className="flex-row justify-between gap-2 sm:justify-between">
          {product?.imageUrl ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleDelete}
              disabled={isPending}
              className="text-destructive hover:text-destructive"
            >
              <Trash2Icon className="mr-1.5 size-4" aria-hidden="true" />
              Xóa ảnh
            </Button>
          ) : (
            <span />
          )}

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Đóng
            </Button>
            <Button type="button" onClick={handleUpload} disabled={isPending || !selectedFile}>
              {uploadMutation.isPending ? 'Đang tải...' : 'Lưu ảnh'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
