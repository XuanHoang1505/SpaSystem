import { CounterPaymentNote } from '@/features/orders/components/CounterPaymentNote';
import {
  ChevronRightIcon,
  ClockIcon,
  InfoIcon,
  RotateCcwIcon,
  UserRoundIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { MyAppointmentListItem } from '@spa/shared-types';
import { StatusBadge } from '@/components/shared/StatusBadge/StatusBadge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { catalogPolicies } from '@/features/services/catalogPolicies';
import { formatLocalTime, formatTimeUtc } from '@/lib/formatting/formatters';
import { durationMinutes, vietnamNow, weekdayName } from '@/lib/formatting/vietnamTime';
import { cn } from '@/lib/utils';
import { appointmentStatusBadge } from '../appointmentStatus';
import { bookingPath } from '../bookingParams';

const upcomingStatuses: readonly MyAppointmentListItem['status'][] = [
  'held',
  'pending_confirmation',
  'confirmed',
];

const rebookableStatuses: readonly MyAppointmentListItem['status'][] = [
  'completed',
  'cancelled',
  'hold_expired',
  'no_show',
];

function sourceLabel(appointment: MyAppointmentListItem): string {
  if (appointment.treatmentSession) {
    const pkgName = appointment.treatmentSession.packageName.trim();
    const label = /^liệu trình\b/i.test(pkgName) ? pkgName : `Liệu trình ${pkgName}`;
    return `${label} · Buổi ${appointment.treatmentSession.sequenceNumber}`;
  }
  return appointment.source === 'entitlement' ? 'Dịch vụ đã mua' : 'Đặt ngay';
}

function dateParts(isoDate: string): { day: string; month: string; weekday: string } {
  const parts = isoDate.split('-');
  const day = parts[2] ?? '';
  const monthNum = Number(parts[1]);
  const month = Number.isFinite(monthNum) && monthNum > 0 ? `Th${monthNum}` : '';
  return { day, month, weekday: weekdayName(isoDate) };
}

function relativeDayLabel(isoDate: string, todayDate: string): string | null {
  const target = Date.parse(`${isoDate}T00:00:00Z`);
  const today = Date.parse(`${todayDate}T00:00:00Z`);
  if (!Number.isFinite(target) || !Number.isFinite(today)) return null;
  const diffDays = Math.round((target - today) / 86_400_000);
  if (diffDays === 0) return 'Hôm nay';
  if (diffDays === 1) return 'Ngày mai';
  if (diffDays > 1 && diffDays <= 14) return `Còn ${diffDays} ngày`;
  return null;
}

function dateTileClass(status: MyAppointmentListItem['status']): string {
  if (status === 'held') {
    return 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300';
  }
  if (status === 'confirmed' || status === 'pending_confirmation') {
    return 'border-primary/25 bg-primary/10 text-primary';
  }
  if (status === 'completed') {
    return 'border-border/70 bg-muted/50 text-foreground';
  }
  return 'border-border/70 bg-muted/40 text-muted-foreground';
}

/** One appointment card: date tile + core details + contextual actions. */
export function AppointmentCard({
  appointment,
  onReschedule,
  onCancel,
}: {
  appointment: MyAppointmentListItem;
  onReschedule: (appointment: MyAppointmentListItem) => void;
  onCancel: (appointment: MyAppointmentListItem) => void;
}) {
  const badge = appointmentStatusBadge(appointment.status);
  const isUpcoming = upcomingStatuses.includes(appointment.status);
  const minutes = durationMinutes(appointment.startTime, appointment.endTime);
  const { day, month, weekday } = dateParts(appointment.date);
  const todayDate = vietnamNow().date;
  const countdown = isUpcoming ? relativeDayLabel(appointment.date, todayDate) : null;
  const changeable = appointment.canReschedule || appointment.canCancel;
  const canRebook =
    rebookableStatuses.includes(appointment.status) && appointment.source !== 'session';

  return (
    <article className="space-y-3.5 rounded-2xl border bg-card p-4 transition-colors hover:border-border/90 sm:p-5">
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-start">
        {/* Date tile */}
        <div
          className={cn(
            'flex shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 sm:w-[76px] sm:flex-col sm:justify-center sm:gap-0.5 sm:px-2 sm:py-2.5 sm:text-center',
            dateTileClass(appointment.status),
          )}
        >
          <div className="flex items-baseline gap-1.5 sm:flex-col sm:items-center sm:gap-0">
            <span className="text-[11px] font-semibold tracking-wider uppercase opacity-80">
              {month}
            </span>
            <span className="font-heading text-xl leading-tight font-bold sm:text-2xl">{day}</span>
          </div>
          <span className="text-xs font-medium opacity-80 sm:text-[11px]">{weekday}</span>
        </div>

        {/* Core details */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {sourceLabel(appointment)}
              </span>
              {countdown && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {countdown}
                </span>
              )}
            </div>
            <StatusBadge label={badge.label} tone={badge.tone} status={appointment.status} />
          </div>

          <h3 className="font-heading text-lg font-semibold leading-snug text-foreground">
            <Link
              to={`/my-bookings/${appointment.id}`}
              className="transition-colors hover:text-primary"
            >
              {appointment.service.name}
            </Link>
          </h3>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground/90">
              <ClockIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              {`${formatLocalTime(appointment.startTime)} – ${formatLocalTime(appointment.endTime)}`}
              <span className="font-normal text-muted-foreground">{`(${minutes} phút)`}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <UserRoundIcon className="size-3.5 shrink-0" aria-hidden="true" />
              {`KTV: ${appointment.staff.fullName}`}
            </span>
          </div>

          <CounterPaymentNote order={appointment.order} />
        </div>
      </div>

      {appointment.status === 'held' && appointment.holdExpiresAtUtc && (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{`Giữ chỗ đến ${formatTimeUtc(appointment.holdExpiresAtUtc)}. Hãy thanh toán để giữ lịch hẹn này.`}</span>
            <Button asChild size="sm">
              <Link to={`/my-bookings/${appointment.id}`}>Xem và thanh toán</Link>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t pt-3">
        {changeable ? (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <InfoIcon className="size-3.5 shrink-0" aria-hidden="true" />
            {`Có thể đổi hoặc hủy trước giờ hẹn ${catalogPolicies.customerChangeCutoffHours} giờ`}
          </p>
        ) : (
          <span className="text-xs text-muted-foreground">
            {appointment.order?.code ? `Mã đơn: ${appointment.order.code}` : ''}
          </span>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {canRebook && (
            <Button asChild variant="outline" size="sm" className="gap-1.5">
              <Link to={bookingPath({ kind: 'service', serviceId: appointment.service.id })}>
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                Đặt lại
              </Link>
            </Button>
          )}
          {appointment.canReschedule && (
            <Button variant="outline" size="sm" onClick={() => onReschedule(appointment)}>
              Đổi giờ hẹn
            </Button>
          )}
          {appointment.canCancel && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onCancel(appointment)}
              className="hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive"
            >
              Hủy lịch
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link to={`/my-bookings/${appointment.id}`}>
              Chi tiết
              <ChevronRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
