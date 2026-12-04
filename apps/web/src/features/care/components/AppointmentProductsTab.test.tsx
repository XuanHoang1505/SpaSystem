import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppointmentDetail, AppointmentProductsDto } from '@spa/shared-types';
import { AppointmentProductsTab } from './AppointmentProductsTab';
import { ProductsUsedList } from '@/features/care-products';

const mockGetProducts = vi.fn();
const mockSaveProducts = vi.fn();
const mockPickerList = vi.fn();

vi.mock('@/lib/api/care', () => ({
  callCare: vi.fn((fn: (api: unknown) => Promise<unknown>) =>
    fn({
      getAppointmentProducts: mockGetProducts,
      saveAppointmentProducts: mockSaveProducts,
    }),
  ),
}));

vi.mock('@/lib/api/careProducts', () => ({
  callCareProducts: vi.fn((fn: (api: unknown) => Promise<unknown>) =>
    fn({
      list: mockPickerList,
    }),
  ),
}));

const baseAppointment: AppointmentDetail = {
  id: 'appt-1',
  date: '2026-12-03',
  startTime: '09:00',
  endTime: '10:00',
  status: 'confirmed',
  customer: { id: 'c-1', fullName: 'Nguyễn Thị Lan', phoneNumber: '0901234567' },
  staff: { id: 's-1', fullName: 'KTV An' },
  service: { id: 'sv-1', name: 'Chăm sóc da cơ bản' },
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

function renderTab(appointment = baseAppointment) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AppointmentProductsTab appointment={appointment} />
    </QueryClientProvider>,
  );
}

describe('AppointmentProductsTab & ProductsUsedList (CPR-UI-T06..T08)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('CPR-UI-T06: lets staff pick active product, add note, and save when canEdit=true', async () => {
    const initial: AppointmentProductsDto = {
      appointmentId: 'appt-1',
      canEdit: true,
      editDeadlineDate: null,
      items: [],
    };
    mockGetProducts.mockResolvedValueOnce(initial);
    mockPickerList.mockResolvedValueOnce({
      items: [
        {
          id: 'p-1',
          name: 'Tinh chất Hyalu B5',
          brand: 'La Roche-Posay',
          category: 'serum',
          description: null,
          imageUrl: null,
          isActive: true,
          usageCount: 3,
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
      appointmentId: 'appt-1',
      canEdit: true,
      editDeadlineDate: null,
      items: [
        {
          id: 'ap-1',
          careProductId: 'p-1',
          name: 'Tinh chất Hyalu B5',
          brand: 'La Roche-Posay',
          imageUrl: null,
          note: 'Vùng chữ T',
          sortOrder: 1,
          isProductActive: true,
        },
      ],
    });

    renderTab();
    expect(await screen.findByText('Chưa ghi nhận sản phẩm nào cho buổi này')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Thêm sản phẩm/i })[0]!);
    fireEvent.click(await screen.findByText('Tinh chất Hyalu B5'));
    fireEvent.click(screen.getByRole('button', { name: /^Xong$/i }));

    const noteInput = screen.getByLabelText('Ghi chú cho Tinh chất Hyalu B5');
    fireEvent.change(noteInput, { target: { value: 'Vùng chữ T' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu sản phẩm/i }));

    await waitFor(() => {
      expect(mockSaveProducts).toHaveBeenCalledWith('appt-1', {
        products: [{ careProductId: 'p-1', note: 'Vùng chữ T' }],
      });
    });
  });

  it('CPR-UI-T07: renders read-only banner when canEdit=false and shows Ngừng dùng badge for inactive product', async () => {
    mockGetProducts.mockResolvedValueOnce({
      appointmentId: 'appt-1',
      canEdit: false,
      editDeadlineDate: '2026-11-20',
      items: [
        {
          id: 'ap-1',
          careProductId: 'p-old',
          name: 'Mặt nạ cũ',
          brand: 'Brand X',
          imageUrl: null,
          note: 'Đắp 10 phút',
          sortOrder: 1,
          isProductActive: false,
        },
      ],
    });

    renderTab({ ...baseAppointment, status: 'completed' });
    expect(await screen.findByText('Mặt nạ cũ')).toBeInTheDocument();
    expect(screen.getByText('Ngừng dùng')).toBeInTheDocument();
    expect(screen.getByText(/Đã quá hạn chỉnh sửa sản phẩm/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Lưu sản phẩm/i })).not.toBeInTheDocument();
  });

  it('CPR-UI-T08: ProductsUsedList hides when empty and renders compact items when populated', () => {
    const { container, rerender } = render(<ProductsUsedList products={[]} />);
    expect(container.firstChild).toBeNull();

    rerender(
      <ProductsUsedList
        products={[
          {
            careProductId: 'p-1',
            name: 'Kem chống nắng SPF50+',
            brand: 'Anessa',
            imageUrl: null,
            note: 'Thoa cuối buổi',
          },
        ]}
      />,
    );
    expect(screen.getByText('Sản phẩm đã dùng')).toBeInTheDocument();
    expect(screen.getByText('Kem chống nắng SPF50+')).toBeInTheDocument();
    expect(screen.getByText('Thoa cuối buổi')).toBeInTheDocument();
  });
});
