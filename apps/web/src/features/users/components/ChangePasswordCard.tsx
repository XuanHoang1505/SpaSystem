import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Eye, EyeOff, Loader2, ShieldAlert } from 'lucide-react';
import { ApiClientError, usersErrorCodes } from '@spa/api-client';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { changePasswordSchema, type ChangePasswordFormValues } from '../schemas';
import { useChangePassword } from '../hooks/useChangePassword';

/**
 * An account created by Google sign-in has no password yet (Q-84): it cannot "change" one, so the tab explains how to
 * set one through password reset instead of showing a form that would always fail.
 */
export function ChangePasswordCard({ hasPassword = true }: { hasPassword?: boolean }) {
  return hasPassword ? <ChangePasswordForm /> : <NoPasswordNotice />;
}

function NoPasswordNotice() {
  return (
    <div id="doi-mat-khau" className="max-w-lg">
      <div className="flex items-start gap-3 rounded-xl border bg-muted/20 p-4 sm:p-5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <ShieldAlert className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-foreground">Tài khoản chưa có mật khẩu</p>
            <Badge variant="outline" className="text-[11px] font-normal">
              Đăng nhập Google
            </Badge>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Bạn đang đăng nhập bằng tài khoản Google. Nếu muốn đăng nhập bằng email hoặc số điện
            thoại, hãy đăng xuất rồi chọn &quot;Quên mật khẩu?&quot; ở trang đăng nhập để tạo mật
            khẩu qua mã gửi tới email.
          </p>
        </div>
      </div>
    </div>
  );
}

function ChangePasswordForm() {
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [rateLimitAlert, setRateLimitAlert] = useState<string | null>(null);

  const changePasswordMutation = useChangePassword();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setRateLimitAlert(null);
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      reset();
      toast.success('Đổi mật khẩu thành công. Các phiên đăng nhập khác đã được thu hồi.');
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (
          error.status === 429 ||
          error.errors.some((e) => e.code === usersErrorCodes.rateLimited)
        ) {
          setRateLimitAlert('Bạn đã thao tác quá nhiều lần, vui lòng thử lại sau ít phút.');
          return;
        }

        let handled = false;
        for (const err of error.errors) {
          if (
            err.code === usersErrorCodes.invalidCurrentPassword ||
            err.code === 'password_mismatch' ||
            err.code === 'invalid_password'
          ) {
            setError('currentPassword', {
              message: 'Mật khẩu hiện tại không chính xác.',
            });
            handled = true;
          } else if (err.code === 'password_unchanged' || err.code === 'password_same_as_current') {
            setError('newPassword', {
              message: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
            });
            handled = true;
          } else if (err.code === usersErrorCodes.passwordTooWeak) {
            setError('newPassword', {
              message: 'Mật khẩu chưa đủ độ mạnh.',
            });
            handled = true;
          } else if (err.field) {
            const field = err.field.charAt(0).toLowerCase() + err.field.slice(1);
            if (
              field === 'currentPassword' ||
              field === 'newPassword' ||
              field === 'confirmPassword'
            ) {
              setError(field as keyof ChangePasswordFormValues, { message: err.message });
              handled = true;
            }
          }
        }

        if (!handled) {
          toast.error(error.message || 'Không thể đổi mật khẩu, vui lòng thử lại.');
        }
      } else {
        toast.error('Đã xảy ra lỗi, vui lòng thử lại sau.');
      }
    }
  };

  const isBusy = isSubmitting || changePasswordMutation.isPending;

  return (
    <div id="doi-mat-khau" className="max-w-md space-y-5">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">Đổi mật khẩu</h2>
        <p className="text-xs text-muted-foreground">
          Sau khi đổi mật khẩu, các phiên đăng nhập trên thiết bị khác sẽ được đăng xuất.
        </p>
      </div>

      {rateLimitAlert && (
        <Alert variant="destructive">
          <AlertDescription>{rateLimitAlert}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="currentPassword">
            Mật khẩu hiện tại <span className="text-destructive">*</span>
          </Label>
          <div className="relative">
            <Input
              id="currentPassword"
              type={showCurrent ? 'text' : 'password'}
              {...register('currentPassword')}
              disabled={isBusy}
              aria-invalid={!!errors.currentPassword}
              className="pr-10"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowCurrent((prev) => !prev)}
              tabIndex={-1}
              aria-label={showCurrent ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="absolute top-0 right-0 h-full px-3 text-muted-foreground hover:text-foreground"
            >
              {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </Button>
          </div>
          {errors.currentPassword && (
            <p className="text-xs text-destructive">{errors.currentPassword.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="newPassword">
            Mật khẩu mới <span className="text-destructive">*</span>
          </Label>
          <div className="relative">
            <Input
              id="newPassword"
              type={showNew ? 'text' : 'password'}
              {...register('newPassword')}
              disabled={isBusy}
              aria-invalid={!!errors.newPassword}
              className="pr-10"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowNew((prev) => !prev)}
              tabIndex={-1}
              aria-label={showNew ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="absolute top-0 right-0 h-full px-3 text-muted-foreground hover:text-foreground"
            >
              {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </Button>
          </div>
          {errors.newPassword && (
            <p className="text-xs text-destructive">{errors.newPassword.message}</p>
          )}
          <p className="text-xs text-muted-foreground">
            Từ 8–128 ký tự, gồm ít nhất một chữ cái và một chữ số.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">
            Xác nhận mật khẩu mới <span className="text-destructive">*</span>
          </Label>
          <div className="relative">
            <Input
              id="confirmPassword"
              type={showConfirm ? 'text' : 'password'}
              {...register('confirmPassword')}
              disabled={isBusy}
              aria-invalid={!!errors.confirmPassword}
              className="pr-10"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowConfirm((prev) => !prev)}
              tabIndex={-1}
              aria-label={showConfirm ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="absolute top-0 right-0 h-full px-3 text-muted-foreground hover:text-foreground"
            >
              {showConfirm ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </Button>
          </div>
          {errors.confirmPassword && (
            <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
          )}
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={isBusy} className="gap-2">
            {isBusy && <Loader2 className="size-4 animate-spin" />}
            Đổi mật khẩu
          </Button>
        </div>
      </form>
    </div>
  );
}
