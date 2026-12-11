import { useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, UserRound } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { AccountPage } from '@/components/layout/AccountLayout/AccountPage';
import { ErrorState } from '@/components/shared/ErrorState/ErrorState';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { useMe } from '../hooks/useMe';
import { ProfileCard } from './ProfileCard';
import { ChangePasswordCard } from './ChangePasswordCard';

type AccountTab = 'profile' | 'password';

export function AccountView() {
  useDocumentTitle('Thông tin tài khoản');
  const { data: user, isLoading, isError, refetch, isRefetching } = useMe();
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const role = useAuthStore((state) => state.user?.role);
  const isWorkspace = role === 'owner' || role === 'staff';
  const breadcrumbs = isWorkspace
    ? undefined
    : [{ label: 'Trang chủ', to: '/' }, { label: 'Tài khoản' }];

  const activeTab: AccountTab = hash === '#doi-mat-khau' ? 'password' : 'profile';

  const handleTabChange = (nextTab: AccountTab) => {
    if (nextTab === 'password') {
      navigate(`${pathname}#doi-mat-khau`, { replace: true });
    } else {
      navigate(pathname, { replace: true });
    }
  };

  return (
    <AccountPage
      breadcrumbs={breadcrumbs}
      compact={isWorkspace}
      title="Thông tin tài khoản"
      toolbar={
        <div role="tablist" aria-label="Mục tài khoản" className="flex gap-6 border-b">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profile'}
            onClick={() => handleTabChange('profile')}
            className={cn(
              '-mb-px inline-flex items-center gap-2 border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
              activeTab === 'profile'
                ? 'border-primary font-semibold text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <UserRound className="size-4" aria-hidden="true" />
            <span>Hồ sơ cá nhân</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'password'}
            onClick={() => handleTabChange('password')}
            className={cn(
              '-mb-px inline-flex items-center gap-2 border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
              activeTab === 'password'
                ? 'border-primary font-semibold text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <KeyRound className="size-4" aria-hidden="true" />
            <span>Đổi mật khẩu</span>
          </button>
        </div>
      }
    >
      {isLoading ? (
        <div className="space-y-6">
          <Skeleton className="h-28 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Skeleton className="h-14 w-full rounded-lg sm:col-span-2" />
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </div>
        </div>
      ) : isError || !user ? (
        <div className="py-8">
          <ErrorState
            title="Không tải được thông tin tài khoản"
            message="Vui lòng kiểm tra lại kết nối mạng hoặc thử lại sau."
            onRetry={() => refetch()}
            retrying={isRefetching}
          />
        </div>
      ) : activeTab === 'password' ? (
        <ChangePasswordCard hasPassword={user.hasPassword} />
      ) : (
        <ProfileCard user={user} />
      )}
    </AccountPage>
  );
}
