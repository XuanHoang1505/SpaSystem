import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Camera, Trash2, Loader2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useUploadAvatar, useDeleteAvatar } from '../hooks/useAvatar';
import { ApiClientError } from '@spa/api-client';

interface AvatarUploaderProps {
  avatarUrl: string | null;
  fullName: string;
  children?: ReactNode;
}

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

export function AvatarUploader({ avatarUrl, fullName, children }: AvatarUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const uploadMutation = useUploadAvatar();
  const deleteMutation = useDeleteAvatar();

  const isBusy = uploadMutation.isPending || deleteMutation.isPending;

  const initials =
    fullName
      .split(' ')
      .filter(Boolean)
      .slice(-2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'U';

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Reset input value so re-selecting the same file triggers onChange
    event.target.value = '';

    if (!ALLOWED_TYPES.includes(file.type) || file.size > MAX_FILE_SIZE) {
      toast.error('Ảnh phải có định dạng PNG, JPG, WEBP và dung lượng không quá 5MB.');
      return;
    }

    try {
      await uploadMutation.mutateAsync(file);
      toast.success('Tải ảnh đại diện thành công.');
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 503) {
        toast.error('Dịch vụ lưu trữ ảnh tạm thời không khả dụng, vui lòng thử lại sau.');
      } else {
        toast.error('Không thể tải ảnh đại diện lên, vui lòng thử lại sau.');
      }
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync();
      setDeleteOpen(false);
      toast.success('Đã xóa ảnh đại diện.');
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 503) {
        toast.error('Dịch vụ lưu trữ ảnh tạm thời không khả dụng, vui lòng thử lại sau.');
      } else {
        toast.error('Không thể xóa ảnh đại diện, vui lòng thử lại sau.');
      }
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-muted/25 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="flex min-w-0 flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            aria-label="Đổi ảnh đại diện"
            className="group relative block rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed"
          >
            <Avatar className="size-20 shadow-xs ring-2 ring-background">
              {avatarUrl && <AvatarImage src={avatarUrl} alt={fullName} className="object-cover" />}
              <AvatarFallback className="bg-primary/10 text-xl font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span
              aria-hidden="true"
              className="absolute right-0 bottom-0 flex size-7 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-xs transition-colors group-hover:bg-accent group-hover:text-accent-foreground"
            >
              {isBusy ? (
                <Loader2 className="size-3.5 animate-spin text-primary" />
              ) : (
                <Camera className="size-3.5" />
              )}
            </span>
          </button>
        </div>

        {children && <div className="min-w-0 flex-1">{children}</div>}
      </div>

      <div className="flex shrink-0 flex-col items-center gap-1.5 sm:items-end">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleFileChange}
          disabled={isBusy}
          aria-label="Chọn tập tin ảnh đại diện"
        />

        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            aria-label="Tải ảnh đại diện mới"
            className="gap-1.5 bg-background"
          >
            {uploadMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Camera className="size-3.5" />
            )}
            Đổi ảnh
          </Button>

          {avatarUrl && (
            <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  aria-label="Xóa ảnh đại diện"
                  className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  {deleteMutation.isPending ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="size-3.5" />
                  )}
                  Xóa
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Xác nhận xóa ảnh đại diện?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Ảnh đại diện của bạn sẽ bị gỡ bỏ và quay về chữ cái đại diện mặc định.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={isBusy}>Hủy</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(e) => {
                      e.preventDefault();
                      handleDelete();
                    }}
                    disabled={isBusy}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {deleteMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                    Xóa ảnh
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>

        <p className="text-[11px] text-muted-foreground">PNG, JPG, WEBP · Tối đa 5MB</p>
      </div>
    </div>
  );
}
