import {
  ArrowRightIcon,
  BanknoteIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CheckIcon,
  ClockIcon,
  SparklesIcon,
  UserIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { OrderPaymentMethod } from '@spa/shared-types';
import vnpayLogo from '@/assets/images/vnpay_icon.png';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { catalogPolicies } from '@/features/services/catalogPolicies';
import { formatCurrency } from '@/lib/formatting/formatters';
import { formatLongDate } from '@/lib/formatting/vietnamTime';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  service: string;
  date: string;
  time: string;
  staff: string;
  total: number;
  pending: boolean;
  onClose: () => void;
  onConfirm: (method: OrderPaymentMethod) => void;
}

const PAYMENT_OPTIONS: readonly {
  value: OrderPaymentMethod;
  label: string;
  badge?: string;
  description: string;
  chips?: readonly string[];
}[] = [
  {
    value: 'pay_at_spa',
    label: 'Trả tại spa',
    badge: 'Xác nhận ngay',
    description: 'Xác nhận lịch ngay, thanh toán tiền mặt khi đến spa.',
  },
  {
    value: 'vnpay',
    label: 'VNPay',
    description: 'Thanh toán trực tuyến qua cổng VNPay để xác nhận lịch.',
    chips: ['VNPAY-QR', 'Thẻ ATM / Ngân hàng'],
  },
];

export function BookingPaymentDialog({
  open,
  service,
  date,
  time,
  staff,
  total,
  pending,
  onClose,
  onConfirm,
}: Props) {
  const [method, setMethod] = useState<OrderPaymentMethod>('pay_at_spa');

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] max-w-[calc(100vw-1.5rem)] gap-0 overflow-y-auto rounded-2xl border-border/80 p-0 shadow-xl sm:max-w-[480px]">
        <DialogHeader className="px-5 pt-5 pb-4 text-left sm:px-6 sm:pt-6">
          <div className="flex items-start gap-3">
            <span
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"
              aria-hidden="true"
            >
              <CalendarCheckIcon className="size-5" />
            </span>
            <div className="min-w-0 space-y-1 pr-6">
              <DialogTitle className="font-heading text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                Xác nhận lịch hẹn
              </DialogTitle>
              <DialogDescription className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Kiểm tra lại thông tin buổi chăm sóc và chọn hình thức thanh toán.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 px-5 pb-5 sm:px-6">
          {/* Tóm tắt lịch hẹn + tổng tiền */}
          <div className="rounded-xl border border-border/80 bg-muted/35 p-4">
            <dl className="space-y-2.5 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
                  <SparklesIcon className="size-3.5 text-primary" aria-hidden="true" />
                  <span>Dịch vụ</span>
                </dt>
                <dd className="text-right font-medium text-foreground">{service}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
                  <CalendarDaysIcon className="size-3.5 text-primary" aria-hidden="true" />
                  <span>Thời gian</span>
                </dt>
                <dd className="text-right font-medium text-foreground">
                  {time} · {formatLongDate(date)}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
                  <UserIcon className="size-3.5 text-primary" aria-hidden="true" />
                  <span>Kỹ thuật viên</span>
                </dt>
                <dd className="text-right font-medium text-foreground">{staff}</dd>
              </div>
            </dl>

            <div className="mt-3.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border/70 pt-3">
              <span className="text-sm font-medium text-muted-foreground">Tổng thanh toán</span>
              <span className="font-heading text-xl font-semibold text-primary tabular-nums sm:text-2xl">
                {formatCurrency(total)}
              </span>
            </div>
          </div>

          {/* Phương thức thanh toán */}
          <fieldset disabled={pending} className="space-y-2.5">
            <legend className="mb-2.5 text-sm font-semibold text-foreground">
              Phương thức thanh toán
            </legend>
            {PAYMENT_OPTIONS.map((option) => {
              const selected = method === option.value;
              const inputId = `booking-payment-method-${option.value}`;
              const descId = `payment-desc-${option.value}`;

              return (
                <div
                  key={option.value}
                  onClick={() => {
                    if (!pending) setMethod(option.value);
                  }}
                  className={cn(
                    'relative flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all',
                    pending && 'cursor-not-allowed opacity-70',
                    selected
                      ? 'border-primary bg-primary/[0.04] ring-1 ring-primary/25'
                      : 'border-border bg-card hover:border-primary/40 hover:bg-muted/30',
                  )}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name="paymentMethod"
                    value={option.value}
                    checked={selected}
                    aria-describedby={descId}
                    onChange={() => setMethod(option.value)}
                    className="peer sr-only"
                  />

                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border',
                      option.value === 'pay_at_spa'
                        ? 'border-primary/20 bg-primary/10 text-primary'
                        : 'border-border/80 bg-white',
                    )}
                  >
                    {option.value === 'pay_at_spa' ? (
                      <BanknoteIcon className="size-5" />
                    ) : (
                      <img src={vnpayLogo} alt="" className="size-full scale-110 object-contain" />
                    )}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor={inputId}
                        className="cursor-pointer text-sm font-semibold text-foreground"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {option.label}
                      </label>
                      {option.badge && (
                        <Badge
                          variant="secondary"
                          className="h-5 rounded-full bg-primary/10 px-2 text-[11px] font-medium text-primary"
                        >
                          {option.badge}
                        </Badge>
                      )}
                    </div>
                    <p id={descId} className="text-xs leading-relaxed text-muted-foreground">
                      {option.description}
                    </p>
                    {option.chips && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5" aria-hidden="true">
                        {option.chips.map((chip) => (
                          <span
                            key={chip}
                            className="rounded-md border border-border/80 bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40 peer-focus-visible:ring-offset-2',
                      selected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/35 bg-background',
                    )}
                  >
                    {selected && <CheckIcon className="size-3 stroke-[3]" />}
                  </span>
                </div>
              );
            })}
          </fieldset>

          {method === 'vnpay' && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
              <ClockIcon className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
              <p>Chỗ được giữ {catalogPolicies.paymentTimeoutMinutes} phút để bạn thanh toán.</p>
            </div>
          )}
        </div>

        <DialogFooter className="flex-col-reverse gap-2 border-t bg-muted/20 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <Button
            variant="outline"
            disabled={pending}
            onClick={onClose}
            className="h-10 rounded-xl sm:px-5"
          >
            Quay lại
          </Button>
          <Button
            disabled={pending}
            loading={pending}
            onClick={() => onConfirm(method)}
            className="h-10 rounded-xl shadow-xs sm:px-5"
          >
            {method === 'pay_at_spa' ? 'Xác nhận đặt lịch' : 'Đến VNPay'}
            {!pending &&
              (method === 'pay_at_spa' ? (
                <CheckIcon className="size-4" aria-hidden="true" />
              ) : (
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              ))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
