import type { OrderDetail } from '@spa/shared-types';
import { formatCurrency } from '@/lib/formatting/formatters';

type Summary = Pick<OrderDetail, 'status' | 'paymentMethod' | 'remainingAmount' | 'grandTotal'>;

export function CounterPaymentNote({ order }: { order?: Summary | null }) {
  if (order?.paymentMethod !== 'pay_at_spa' || order.grandTotal === 0) return null;
  const label = order.status === 'pending_payment'
    ? `Cần trả tại spa ${formatCurrency(order.remainingAmount)}`
    : order.status === 'paid' ? 'Đã thanh toán tại spa' : 'Trả tại spa · Đã hủy';
  return <p className="text-sm font-medium">{label}</p>;
}
