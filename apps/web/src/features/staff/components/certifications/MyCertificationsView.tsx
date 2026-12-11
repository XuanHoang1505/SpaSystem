import { PageHeader } from '@/components/shared/PageHeader/PageHeader';
import { useAuthStore } from '@/stores/authStore';
import { useMyCertificationActions, useMyCertifications } from '../../hooks/useStaffCertifications';
import { CertificationList } from './CertificationList';

/** `/staff/certifications`: the staff member declares their own certifications, the owner reviews them (BR-STF-14). */
export function MyCertificationsView() {
  const userId = useAuthStore((state) => state.user?.id ?? '');
  const query = useMyCertifications();
  const actions = useMyCertificationActions();

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
      <PageHeader title="Bằng cấp của tôi" className="border-b pb-3" />
      <CertificationList mode="self" staffMemberId={userId} query={query} actions={actions} />
    </section>
  );
}
