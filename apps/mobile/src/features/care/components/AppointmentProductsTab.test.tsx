import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { AppointmentDetail } from '@spa/shared-types';
import { AppointmentProductsTab } from './AppointmentProductsTab';
import { ProductsUsedSection } from './ProductsUsedSection';

const mockGetProducts = jest.fn();
const mockSaveProducts = jest.fn();
const mockListProducts = jest.fn();

jest.mock('@/lib/api/care', () => ({
  callCare: jest.fn((fn: (api: unknown) => Promise<unknown>) =>
    fn({
      getAppointmentProducts: mockGetProducts,
      saveAppointmentProducts: mockSaveProducts,
    }),
  ),
}));

jest.mock('@/lib/api/careProducts', () => ({
  callCareProducts: jest.fn((fn: (api: unknown) => Promise<unknown>) =>
    fn({
      list: mockListProducts,
    }),
  ),
}));

const appointment: AppointmentDetail = {
  id: 'appt-m-1',
  date: '2026-12-03',
  startTime: '09:00',
  endTime: '10:00',
  status: 'confirmed',
  customer: { id: 'c-1', fullName: 'Nguyễn Lan', phoneNumber: '0901234567' },
  staff: { id: 's-1', fullName: 'KTV An' },
  service: { id: 'sv-1', name: 'Chăm sóc da' },
  holdExpiresAtUtc: null,
  cancelledAtUtc: null,
  cancellationReason: null,
  note: null,
  createdAtUtc: '2026-12-01T00:00:00Z',
  allergies: [],
  treatmentSession: null,
  hasSkinProfile: false,
  skinProfileId: null,
};

function renderWithClient(node: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

describe('Mobile AppointmentProductsTab & ProductsUsedSection (CPR-UI-T06..T08)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows read-only inactive product badge when canEdit=false', async () => {
    mockGetProducts.mockResolvedValueOnce({
      appointmentId: 'appt-m-1',
      canEdit: false,
      editDeadlineDate: '2026-11-20',
      items: [
        {
          id: 'ap-1',
          careProductId: 'p-1',
          name: 'Mặt nạ trà xanh',
          brand: 'Innisfree',
          imageUrl: null,
          note: 'Đắp 15 phút',
          sortOrder: 1,
          isProductActive: false,
        },
      ],
    });

    renderWithClient(
      <AppointmentProductsTab appointment={{ ...appointment, status: 'completed' }} />,
    );

    expect(await screen.findByText('Mặt nạ trà xanh')).toBeTruthy();
    expect(screen.getByText('Ngừng dùng')).toBeTruthy();
    expect(screen.queryByText('Lưu sản phẩm')).toBeNull();
  });

  it('allows picking a product and saving when canEdit=true', async () => {
    mockGetProducts.mockResolvedValueOnce({
      appointmentId: 'appt-m-1',
      canEdit: true,
      editDeadlineDate: null,
      items: [],
    });
    mockListProducts.mockResolvedValueOnce({
      items: [
        {
          id: 'p-2',
          name: 'Serum Hyalu B5',
          brand: 'LRP',
          category: 'serum',
          description: null,
          imageUrl: null,
          isActive: true,
          usageCount: 1,
        },
      ],
      pageNumber: 1,
      pageSize: 50,
      totalCount: 1,
      totalPages: 1,
      hasPreviousPage: false,
      hasNextPage: false,
    });
    mockSaveProducts.mockResolvedValueOnce({
      appointmentId: 'appt-m-1',
      canEdit: true,
      editDeadlineDate: null,
      items: [],
    });

    renderWithClient(<AppointmentProductsTab appointment={appointment} />);

    fireEvent.press(await screen.findByText('+ Thêm sản phẩm'));
    fireEvent.press(await screen.findByText('Serum Hyalu B5'));
    fireEvent.press(screen.getByText('Xong'));
    fireEvent.press(screen.getByText('Lưu sản phẩm'));

    await waitFor(() => {
      expect(mockSaveProducts).toHaveBeenCalledWith('appt-m-1', {
        products: [{ careProductId: 'p-2', note: null }],
      });
    });
  });

  it('ProductsUsedSection hides when empty and renders items when non-empty', () => {
    const { toJSON, rerender } = render(<ProductsUsedSection products={[]} />);
    expect(toJSON()).toBeNull();

    rerender(
      <ProductsUsedSection
        products={[
          {
            careProductId: 'p-1',
            name: 'Kem chống nắng',
            brand: 'Anessa',
            imageUrl: null,
            note: 'Thoa cuối buổi',
          },
        ]}
      />,
    );
    expect(screen.getByText('Kem chống nắng')).toBeTruthy();
    expect(screen.getByText('Thoa cuối buổi')).toBeTruthy();
  });
});
