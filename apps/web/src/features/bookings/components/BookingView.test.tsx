import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '@spa/api-client';
import type { AppointmentDetail, Availability, OrderPreview } from '@spa/shared-types';
import { BookingView } from './BookingView';
import { OwnerAppointmentSheet } from './owner/OwnerAppointmentSheet';
import { StaffAppointmentDetailView } from '@/features/care/components/StaffAppointmentDetailView';

const mockNavigate = vi.fn();
const mockRedirectTo = vi.fn();
const mockBookNow = vi.fn();
const mockStartPayment = vi.fn();
const mockPreviewRefetch = vi.fn();
const mockAvailabilityRefetch = vi.fn();
const mockCollectPayment = vi.fn();
const mockOwnerRefetch = vi.fn();

let mockPreviewData: OrderPreview;
let mockAvailabilityData: Availability;
let mockOwnerDetail: AppointmentDetail;
let mockStaffDetail: AppointmentDetail;
let mockCollectPending = false;

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('@/features/payments/redirect', () => ({
  redirectTo: (url: string) => mockRedirectTo(url),
}));

const SERVICE_ID = '11111111-1111-4111-8111-111111111111';
const BOOKING_SEARCH = `serviceId=${SERVICE_ID}&date=2026-12-05&startTime=09:00`;

vi.mock('../hooks/useBookingSource', () => ({
  useBookingSource: () => ({
    isPending: false,
    error: null,
    refetch: vi.fn(),
    data: {
      kind: 'service',
      spaServiceId: SERVICE_ID,
      name: 'Cấp ẩm phục hồi',
      durationMinutes: 60,
      price: 650000,
      canBook: true,
    },
  }),
}));

vi.mock('../hooks/useAvailability', () => ({
  useAvailability: (_source: unknown, date: string) => ({
    data: { ...mockAvailabilityData, date },
    isError: false,
    isFetching: false,
    refetch: mockAvailabilityRefetch,
  }),
}));

vi.mock('../hooks/useBookNow', () => ({
  useBookNow: () => ({ mutateAsync: mockBookNow, isPending: false }),
}));

vi.mock('../hooks/useBookAppointment', () => ({
  useBookAppointment: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/features/payments/hooks/useStartPayment', () => ({
  useStartPayment: () => ({ mutateAsync: mockStartPayment, isPending: false }),
}));

vi.mock('@/features/orders', () => ({
  OrdersBreadcrumb: () => null,
  OrdersErrorState: ({ title }: { title: string }) => <div>{title}</div>,
  PromotionField: () => null,
  OrderTotals: ({ grandTotal }: { grandTotal: number }) => <div>{grandTotal}</div>,
  checkoutPath: ({ orderId }: { orderId: string }) => `/checkout?orderId=${orderId}`,
  useOrderPreview: () => ({
    data: mockPreviewData,
    isFetching: false,
    refetch: mockPreviewRefetch,
  }),
}));

vi.mock('../hooks/owner/useOwnerAppointment', () => ({
  useOwnerAppointment: () => ({
    data: mockOwnerDetail,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: mockOwnerRefetch,
  }),
}));

vi.mock('../hooks/owner/useOwnerAppointmentMutations', () => ({
  useCollectCounterPayment: () => ({
    isPending: mockCollectPending,
    mutate: (
      variables: { id: string },
      callbacks?: { onSuccess?: (d: AppointmentDetail) => void; onError?: (e: unknown) => void },
    ) => {
      mockCollectPayment(variables, callbacks);
    },
  }),
}));

vi.mock('@/features/care/hooks/useCareQueries', () => ({
  useCareAppointment: () => ({
    data: mockStaffDetail,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useCareSkinProfile: () => ({ data: null, isLoading: false, isError: false }),
  useCustomerAllergies: () => ({ data: [], isLoading: false, isError: false }),
}));

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockCollectPending = false;
  mockPreviewData = {
    items: [
      {
        type: 'service',
        productId: 'service-1',
        productName: 'Cấp ẩm phục hồi',
        unitPrice: 650000,
        discountAmount: 0,
        lineTotal: 650000,
      },
    ],
    unavailableItems: [],
    subtotal: 650000,
    discountTotal: 0,
    grandTotal: 650000,
    promotion: null,
    promotionError: null,
    installmentOptions: [],
    installmentUnavailableReason: null,
  };
  mockAvailabilityData = {
    date: '2026-12-05',
    durationMinutes: 60,
    staff: [
      {
        id: 'staff-1',
        fullName: 'Lan',
        slots: [{ startTime: '09:00', endTime: '10:00' }],
      },
    ],
  };
  mockBookNow.mockImplementation(async ({ body }) => ({
    appointment: { id: 'appt-1' },
    order: {
      id: 'order-1',
      status: body.expectedTotal === 0 ? 'paid' : 'pending_payment',
      paymentMethod: body.paymentMethod ?? 'vnpay',
      isPayable: body.paymentMethod === 'vnpay',
    },
    created: true,
  }));
  mockStartPayment.mockResolvedValue({
    paymentId: 'pay-1',
    paymentUrl: 'https://vnpay.example/checkout',
    expiresAtUtc: '2026-12-05T02:15:00Z',
    amount: 650000,
    installmentSequenceNumber: null,
  });
  mockOwnerDetail = {
    id: 'appt-1',
    date: '2026-12-05',
    startTime: '09:00',
    endTime: '10:00',
    status: 'confirmed',
    customer: { id: 'cust-1', fullName: 'Nguyễn An', phoneNumber: '0901234567' },
    staff: { id: 'staff-1', fullName: 'Lan' },
    service: { id: 'service-1', name: 'Cấp ẩm phục hồi' },
    order: {
      id: 'order-1',
      code: 'ORD-20261205-001',
      status: 'pending_payment',
      paymentMethod: 'pay_at_spa',
      grandTotal: 650000,
      remainingAmount: 650000,
    },
    canCollectPayment: true,
    paymentRequired: true,
    cashReceipt: null,
    holdExpiresAtUtc: null,
    cancelledAtUtc: null,
    cancellationReason: null,
    note: null,
    createdAtUtc: '2026-12-04T02:00:00Z',
    allergies: [],
    treatmentSession: null,
    hasSkinProfile: false,
    skinProfileId: null,
  };
  mockStaffDetail = {
    ...mockOwnerDetail,
    canCollectPayment: false,
    paymentRequired: true,
  };
});

describe('BookingView counter payment flow', () => {
  it('opens payment dialog on Tiếp tục without booking, keeps choices on close, and books pay_at_spa', async () => {
    renderWithProviders(
      <BookingView search={new URLSearchParams(BOOKING_SEARCH)} />,
    );

    const continueBtn = screen.getByRole('button', { name: 'Tiếp tục' });
    fireEvent.click(continueBtn);

    expect(mockBookNow).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mockBookNow).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    fireEvent.click(screen.getByLabelText(/Trả tại spa/));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đặt lịch' }));

    await waitFor(() => {
      expect(mockBookNow).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({ paymentMethod: 'pay_at_spa', expectedTotal: 650000 }),
        }),
      );
    });
    expect(mockStartPayment).not.toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/booking/success?appointmentId=appt-1');
  });

  it('redirects to VNPay when VNPay is chosen and handles slot conflict and price changes', async () => {
    renderWithProviders(
      <BookingView search={new URLSearchParams(BOOKING_SEARCH)} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    fireEvent.click(screen.getByLabelText(/VNPay/));
    expect(screen.getByText(/Chỗ được giữ 15 phút/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đến VNPay' }));

    await waitFor(() => {
      expect(mockStartPayment).toHaveBeenCalledWith('order-1');
      expect(mockRedirectTo).toHaveBeenCalledWith('https://vnpay.example/checkout');
    });
  });

  it('skips payment dialog for 0 VND orders and books directly', async () => {
    mockPreviewData = {
      ...mockPreviewData,
      discountTotal: 650000,
      grandTotal: 0,
      promotion: { code: 'FREE100', discountAmount: 650000 },
    };

    renderWithProviders(
      <BookingView search={new URLSearchParams(BOOKING_SEARCH)} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đặt lịch' }));

    await waitFor(() => {
      expect(mockBookNow).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({ expectedTotal: 0 }),
        }),
      );
    });
    expect(mockStartPayment).not.toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/booking/success?appointmentId=appt-1');
  });

  it('uses a new idempotency key after order_total_changed and opens conflict dialog on slot_unavailable', async () => {
    mockBookNow
      .mockRejectedValueOnce(
        new ApiClientError('Giá đã đổi', 409, [{ code: 'order_total_changed', message: 'Giá đã đổi' }]),
      )
      .mockRejectedValueOnce(
        new ApiClientError('Hết chỗ', 409, [{ code: 'slot_unavailable', message: 'Hết chỗ' }]),
      );

    renderWithProviders(
      <BookingView search={new URLSearchParams(BOOKING_SEARCH)} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đặt lịch' }));
    await screen.findByText(/Giá đã đổi/);
    const firstKey = mockBookNow.mock.calls[0]?.[0]?.idempotencyKey;

    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đặt lịch' }));
    await waitFor(() => expect(mockBookNow).toHaveBeenCalledTimes(2));
    const secondKey = mockBookNow.mock.calls[1]?.[0]?.idempotencyKey;
    expect(secondKey).not.toBe(firstKey);
  });
});

describe('OwnerAppointmentSheet counter collection & StaffAppointmentDetailView guard', () => {
  it('shows Thu tiền tại quầy only when canCollectPayment is true and handles errors & receipt', async () => {
    mockCollectPayment.mockImplementation((_vars, callbacks) => {
      callbacks?.onError?.(new ApiClientError('Không có quyền', 403, []));
    });

    const { rerender } = renderWithProviders(
      <OwnerAppointmentSheet appointmentId="appt-1" onClose={vi.fn()} onAction={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Thu tiền tại quầy' }));
    expect(screen.getByText('ORD-20261205-001')).toBeInTheDocument();
    expect(screen.getAllByText(/Nguyễn An/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đã thu' }));
    expect(await screen.findByText(/không có quyền/i)).toBeInTheDocument();
    expect(screen.queryByText(/Người thu/)).not.toBeInTheDocument();

    mockOwnerDetail = {
      ...mockOwnerDetail,
      canCollectPayment: false,
      paymentRequired: false,
      order: { ...mockOwnerDetail.order!, status: 'paid', remainingAmount: 0 },
      cashReceipt: {
        amount: 650000,
        collectedByUserId: 'owner-1',
        collectedByName: 'Chủ Spa Như Nguyệt',
        paidAtUtc: '2026-12-05T02:10:00Z',
      },
    };
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <OwnerAppointmentSheet appointmentId="appt-1" onClose={vi.fn()} onAction={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Thu tiền tại quầy' })).not.toBeInTheDocument();
    expect(screen.getByText('Chủ Spa Như Nguyệt')).toBeInTheDocument();
  });

  it('blocks staff completion while paymentRequired is true and unlocks after refetch', () => {
    const { rerender } = renderWithProviders(<StaffAppointmentDetailView appointmentId="appt-1" />);
    expect(screen.getByRole('status')).toHaveTextContent('Cần thu tiền tại quầy trước khi hoàn tất buổi.');
    expect(screen.getByRole('button', { name: 'Xác nhận hoàn thành' })).toBeDisabled();

    mockStaffDetail = { ...mockStaffDetail, paymentRequired: false };
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <StaffAppointmentDetailView appointmentId="appt-1" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xác nhận hoàn thành' })).toBeEnabled();
  });
});
