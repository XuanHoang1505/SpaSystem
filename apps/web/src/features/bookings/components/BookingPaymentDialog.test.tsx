import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { BookingPaymentDialog } from './BookingPaymentDialog';

test('collects a payment choice only on final confirmation', () => {
  const confirm = vi.fn();
  render(<BookingPaymentDialog open service="Cấp ẩm phục hồi" date="2026-12-01" time="09:00" staff="Lan"
    total={650000} pending={false} onClose={vi.fn()} onConfirm={confirm} />);
  fireEvent.click(screen.getByLabelText('Trả tại spa'));
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đặt lịch' }));
  expect(confirm).toHaveBeenCalledWith('pay_at_spa');
  fireEvent.click(screen.getByLabelText('VNPay'));
  fireEvent.click(screen.getByRole('button', { name: 'Đến VNPay' }));
  expect(confirm).toHaveBeenLastCalledWith('vnpay');
});
