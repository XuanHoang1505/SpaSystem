import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { CheckoutScreen } from './CheckoutScreen';

const mockReplace = jest.fn();
const mockBookNow = jest.fn();
const mockCreateOrder = jest.fn();
const mockCreatePayment = jest.fn();
const mockPreviewRefetch = jest.fn();
let mockParams: Record<string, string>;
let mockTotal: number;
let mockCounterOrder: boolean;
const booking = {
  source: 'buy_now', spaServiceId: 'service-1', bookingDate: '2026-12-02',
  bookingStartTime: '09:00', bookingStaffId: 'staff-1', bookingStaffName: 'Lan',
};

jest.mock('expo-router', () => ({
  router: { replace: (path: string) => mockReplace(path), setParams: jest.fn(), canGoBack: () => false },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-linking', () => ({ createURL: () => 'spa://payment/result' }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/features/bookings/hooks/useBookNow', () => ({
  useBookNow: () => ({ mutateAsync: mockBookNow }),
}));
jest.mock('../hooks/useCreateOrder', () => ({
  useCreateOrder: () => ({ mutateAsync: mockCreateOrder }),
}));
jest.mock('../hooks/useCreatePayment', () => ({
  useCreatePayment: () => ({ mutateAsync: mockCreatePayment }),
}));
jest.mock('../hooks/useOrderPreview', () => ({
  useOrderPreview: (req: { promotionCode?: string }) => ({
    refetch: mockPreviewRefetch,
    data: {
      items: [{ type: mockParams.servicePackageId ? 'package' : 'service', productId: 'item-1',
        productName: 'Chăm sóc da', unitPrice: 650000, lineTotal: mockTotal, discountAmount: 650000 - mockTotal }],
      subtotal: 650000, grandTotal: req.promotionCode === 'FREE' ? 0 : mockTotal,
      discountTotal: req.promotionCode === 'FREE' ? 650000 : 650000 - mockTotal,
      promotion: req.promotionCode ? { code: req.promotionCode, discountAmount: 650000 } : null,
      unavailableItems: [], installmentOptions: [],
    },
  }),
}));
jest.mock('../hooks/useOrder', () => ({
  useOrder: () => ({
    data: mockParams.orderId ? {
      id: 'saved-order', grandTotal: 650000, subtotal: 650000, discountTotal: 0,
      paymentMethod: mockCounterOrder ? 'pay_at_spa' : 'vnpay',
      isPayable: !mockCounterOrder, status: 'pending_payment', remainingAmount: 650000,
      items: [{ type: 'service', productId: 'item-1', productName: 'Chăm sóc da', unitPrice: 650000,
        lineTotal: 650000, discountAmount: 0 }], installments: [],
    } : undefined,
  }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { ...booking };
  mockTotal = 650000;
  mockCounterOrder = false;
  mockBookNow.mockImplementation(async ({ body }) => ({
    appointment: { id: 'appointment-from-api' },
    order: { id: 'order-from-api', status: body.expectedTotal === 0 ? 'paid' : 'pending_payment',
      grandTotal: body.expectedTotal, paymentMethod: body.paymentMethod, isPayable: body.paymentMethod === 'vnpay' },
  }));
  mockCreateOrder.mockResolvedValue({ id: 'standard-order', grandTotal: 650000, status: 'pending_payment' });
  mockCreatePayment.mockResolvedValue({ paymentUrl: 'https://gateway.example/unique-attempt' });
});

it('confirms the selected counter booking at its reviewed price without opening a browser', async () => {
  render(<CheckoutScreen />);
  expect(mockBookNow).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole('radio', { name: 'Trả tại spa' }));
  expect(screen.queryByText(/15 phút/)).toBeNull();
  fireEvent.press(screen.getByText('Xác nhận đặt lịch'));
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/booking/success?appointmentId=appointment-from-api'));
  expect(mockBookNow).toHaveBeenCalledWith({
    body: { spaServiceId: 'service-1', date: booking.bookingDate, startTime: '09:00',
      staffMemberId: 'staff-1', paymentMethod: 'pay_at_spa', expectedTotal: 650000 },
    idempotencyKey: expect.any(String),
  });
  expect(mockCreatePayment).not.toHaveBeenCalled();
  expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled();
});

it('reuses the booking key if the first response is lost', async () => {
  mockBookNow.mockRejectedValueOnce(new Error('Mất kết nối'));
  render(<CheckoutScreen />);
  fireEvent.press(screen.getByRole('radio', { name: 'Trả tại spa' }));
  fireEvent.press(screen.getByText('Xác nhận đặt lịch'));
  await screen.findByText('Mất kết nối');
  fireEvent.press(screen.getByText('Xác nhận đặt lịch'));
  await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  expect(mockBookNow.mock.calls[1]).toEqual(mockBookNow.mock.calls[0]);
});

it('opens the payment URL for VNPay and keeps the existing booking when starting payment fails', async () => {
  mockCreatePayment.mockRejectedValueOnce(new Error('Mất kết nối'));
  render(<CheckoutScreen />);
  fireEvent.press(screen.getByRole('radio', { name: 'VNPay' }));
  fireEvent.press(screen.getByText('Đến VNPay'));
  await screen.findByText('Mất kết nối');
  fireEvent.press(screen.getByText('Đến VNPay'));
  await waitFor(() => expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(
    'https://gateway.example/unique-attempt', 'spa://payment/result'));
  expect(mockBookNow).toHaveBeenCalledTimes(1);
  expect(mockCreatePayment).toHaveBeenLastCalledWith({ orderId: 'order-from-api', client: 'mobile' });
});

it('confirms a fully discounted booking without a payment choice or payment attempt', async () => {
  render(<CheckoutScreen />);
  fireEvent.changeText(screen.getByLabelText('Ô nhập mã khuyến mãi'), 'FREE');
  fireEvent.press(screen.getByLabelText('Áp dụng mã khuyến mãi'));
  expect(screen.queryByRole('radio', { name: 'Trả tại spa' })).toBeNull();
  fireEvent.press(screen.getByText('Xác nhận đặt lịch'));
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/booking/success?appointmentId=appointment-from-api'));
  expect(mockBookNow.mock.calls[0]?.[0].body).toMatchObject({ expectedTotal: 0, promotionCode: 'FREE' });
  expect(mockCreatePayment).not.toHaveBeenCalled();
});

it.each([{ source: 'cart' }, { source: 'buy_now', servicePackageId: 'package-1' }, { orderId: 'saved-order' }])(
  'preserves online checkout for %o', async (params) => {
    mockParams = Object.fromEntries(Object.entries(params).filter(([, value]) => typeof value === 'string'));
    render(<CheckoutScreen />);
    expect(screen.queryByRole('radio', { name: 'Trả tại spa' })).toBeNull();
    fireEvent.press(screen.getByText('Thanh toán VNPay'));
    await waitFor(() => expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalled());
    expect(mockCreatePayment).toHaveBeenCalledWith({ orderId: params.orderId ?? 'standard-order', client: 'mobile' });
    expect(mockBookNow).not.toHaveBeenCalled();
  },
);

it('opens a pending counter order from its link without offering VNPay', () => {
  mockParams = { orderId: 'saved-order' };
  mockCounterOrder = true;
  render(<CheckoutScreen />);
  expect(screen.getByText(/Cần trả tại spa/)).toBeOnTheScreen();
  expect(screen.queryByText(/VNPay/)).toBeNull();
  expect(screen.queryByText(/15 phút/)).toBeNull();
});
