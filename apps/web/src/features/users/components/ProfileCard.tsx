import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { CalendarDays, Loader2, Mail, Phone } from 'lucide-react';
import { ApiClientError, usersErrorCodes } from '@spa/api-client';
import type { MeDto } from '@spa/shared-types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { profileSchema, type ProfileFormValues } from '../schemas';
import { useUpdateProfile } from '../hooks/useUpdateProfile';
import { AvatarUploader } from './AvatarUploader';

interface ProfileCardProps {
  user: MeDto;
}

const roleNames: Record<string, string> = {
  customer: 'Khách hàng',
  staff: 'Kỹ thuật viên',
  owner: 'Chủ cơ sở',
};

function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
}

export function ProfileCard({ user }: ProfileCardProps) {
  const updateMutation = useUpdateProfile();

  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    values: {
      fullName: user.fullName ?? '',
      phoneNumber: user.phoneNumber ?? '',
      dateOfBirth: user.dateOfBirth ?? '',
      gender: user.gender ?? null,
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      const normalized = {
        fullName: values.fullName.trim(),
        phoneNumber: user.phoneNumber ?? values.phoneNumber ?? '',
        dateOfBirth: values.dateOfBirth ? values.dateOfBirth : null,
        gender: values.gender ?? null,
      };
      await updateMutation.mutateAsync(normalized);
      reset({
        fullName: normalized.fullName,
        phoneNumber: normalized.phoneNumber,
        dateOfBirth: normalized.dateOfBirth ?? '',
        gender: normalized.gender,
      });
      toast.success('Cập nhật thông tin thành công.');
    } catch (error) {
      if (error instanceof ApiClientError) {
        let handled = false;
        for (const err of error.errors) {
          if (
            err.code === usersErrorCodes.duplicatePhoneNumber ||
            err.code === 'phone_exists' ||
            err.code === 'duplicate_phone'
          ) {
            toast.error('Số điện thoại đã được sử dụng bởi tài khoản khác.');
            handled = true;
          } else if (err.field) {
            const field = err.field.charAt(0).toLowerCase() + err.field.slice(1);
            if (field === 'fullName' || field === 'dateOfBirth' || field === 'gender') {
              setError(field as keyof ProfileFormValues, { message: err.message });
              handled = true;
            }
          }
        }
        if (!handled) {
          toast.error(error.message || 'Không thể cập nhật thông tin.');
        }
      } else {
        toast.error('Đã xảy ra lỗi, vui lòng thử lại sau.');
      }
    }
  };

  const isBusy = isSubmitting || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <AvatarUploader avatarUrl={user.avatarUrl} fullName={user.fullName}>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <h2 className="truncate text-lg font-semibold text-foreground">{user.fullName}</h2>
            <Badge
              variant="secondary"
              className="border-transparent bg-accent text-xs font-medium text-accent-foreground"
            >
              {roleNames[user.role] ?? user.role}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground sm:justify-start">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{user.email}</span>
            </span>
            {user.phoneNumber && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{user.phoneNumber}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Tham gia {formatDate(user.createdAtUtc)}</span>
            </span>
          </div>
        </div>
      </AvatarUploader>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h3 className="text-sm font-semibold text-foreground">Thông tin cá nhân</h3>
          <p className="text-xs text-muted-foreground">
            Liên hệ lễ tân nếu cần thay đổi email hoặc số điện thoại.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="fullName">
              Họ và tên <span className="text-destructive">*</span>
            </Label>
            <Input
              id="fullName"
              {...register('fullName')}
              disabled={isBusy}
              aria-invalid={!!errors.fullName}
            />
            {errors.fullName && (
              <p className="text-xs text-destructive">{errors.fullName.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dateOfBirth">Ngày sinh</Label>
            <Input
              id="dateOfBirth"
              type="date"
              {...register('dateOfBirth')}
              disabled={isBusy}
              aria-invalid={!!errors.dateOfBirth}
            />
            {errors.dateOfBirth && (
              <p className="text-xs text-destructive">{errors.dateOfBirth.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gender">Giới tính</Label>
            <Controller
              name="gender"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value ?? 'none'}
                  onValueChange={(val) => field.onChange(val === 'none' ? null : val)}
                  disabled={isBusy}
                >
                  <SelectTrigger id="gender" className="w-full">
                    <SelectValue placeholder="Chọn giới tính" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Chưa xác định</SelectItem>
                    <SelectItem value="female">Nữ</SelectItem>
                    <SelectItem value="male">Nam</SelectItem>
                    <SelectItem value="other">Khác</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            {errors.gender && <p className="text-xs text-destructive">{errors.gender.message}</p>}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          {isDirty && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() => reset()}
            >
              Hủy
            </Button>
          )}
          <Button type="submit" disabled={!isDirty || isBusy} className="gap-2">
            {isBusy && <Loader2 className="size-4 animate-spin" />}
            Lưu thay đổi
          </Button>
        </div>
      </form>
    </div>
  );
}
