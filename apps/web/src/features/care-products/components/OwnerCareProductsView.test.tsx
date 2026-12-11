import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CareProductDto, CareProductImportResultDto, PagedResponse } from '@spa/shared-types';
import { ApiClientError } from '@spa/api-client';
import { OwnerCareProductsView } from './OwnerCareProductsView';

const mockList = vi.fn();
const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockUploadImage = vi.fn();
const mockDeleteImage = vi.fn();
const mockDownloadTemplate = vi.fn();
const mockImportExcel = vi.fn();

vi.mock('@/lib/api/careProducts', () => ({
  callCareProducts: vi.fn((fn: (api: unknown) => Promise<unknown>) =>
    fn({
      list: mockList,
      create: mockCreate,
      update: mockUpdate,
      delete: mockDelete,
      uploadImage: mockUploadImage,
      deleteImage: mockDeleteImage,
      importExcel: mockImportExcel,
    }),
  ),
  callCareProductsVoid: vi.fn((fn: (api: unknown) => Promise<void>) =>
    fn({
      delete: mockDelete,
      deleteImage: mockDeleteImage,
    }),
  ),
  callCareProductsBlob: vi.fn((fn: (api: unknown) => Promise<Blob>) =>
    fn({
      downloadImportTemplate: mockDownloadTemplate,
    }),
  ),
}));

function sampleProduct(overrides: Partial<CareProductDto> = {}): CareProductDto {
  return {
    id: 'cp-1',
    name: 'Sữa rửa mặt dịu nhẹ',
    brand: 'La Roche-Posay',
    category: 'cleanser',
    description: 'Làm sạch dịu nhẹ',
    imageUrl: null,
    isActive: true,
    usageCount: 0,
    ...overrides,
  };
}

function paged(items: CareProductDto[]): PagedResponse<CareProductDto> {
  return {
    items,
    pageNumber: 1,
    pageSize: 10,
    totalCount: items.length,
    totalPages: items.length > 0 ? 1 : 0,
    hasPreviousPage: false,
    hasNextPage: false,
  };
}

function renderView(initialUrl = '/owner/care-products') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialUrl]}>
        <OwnerCareProductsView />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('OwnerCareProductsView (CPR-UI-T01..T05)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('CPR-UI-T01: renders empty state, data rows, and error retry state', async () => {
    mockList.mockResolvedValueOnce(paged([]));
    renderView();
    expect(await screen.findByText('Chưa có sản phẩm chăm sóc nào')).toBeInTheDocument();

    mockList.mockResolvedValueOnce(paged([sampleProduct({ usageCount: 4 })]));
    renderView();
    expect(await screen.findByText('Sữa rửa mặt dịu nhẹ')).toBeInTheDocument();
    expect(screen.getByText('4 buổi')).toBeInTheDocument();

    mockList.mockRejectedValueOnce(new Error('network fail'));
    renderView();
    expect(
      await screen.findByText('Không tải được danh sách sản phẩm chăm sóc.'),
    ).toBeInTheDocument();
  });

  it('CPR-UI-T02: opens create sheet and attaches care_product_exists error under name', async () => {
    mockList.mockResolvedValue(paged([]));
    mockCreate.mockRejectedValueOnce(
      new ApiClientError('Tên sản phẩm đã tồn tại.', 409, [
        { code: 'care_product_exists', message: 'Tên sản phẩm đã tồn tại.' },
      ]),
    );

    renderView();
    await screen.findByText('Chưa có sản phẩm chăm sóc nào');

    fireEvent.click(screen.getAllByRole('button', { name: /Thêm sản phẩm/i })[0]!);
    fireEvent.change(screen.getByLabelText(/Tên sản phẩm/i), {
      target: { value: 'Serum B5 trùng' },
    });
    const submitButtons = screen.getAllByRole('button', { name: /Thêm sản phẩm/i });
    fireEvent.click(submitButtons[submitButtons.length - 1]!);

    expect(await screen.findByText('Tên sản phẩm đã tồn tại.')).toBeInTheDocument();
  });

  it('CPR-UI-T03: creates a product with an image inside the modal dialog', async () => {
    mockList.mockResolvedValue(paged([]));
    mockCreate.mockResolvedValueOnce(sampleProduct({ id: 'cp-new', name: 'Serum mới' }));
    mockUploadImage.mockResolvedValueOnce({
      imageUrl: 'https://cdn.example/care-products/cp-new.jpg',
    });

    renderView();
    await screen.findByText('Chưa có sản phẩm chăm sóc nào');

    fireEvent.click(screen.getAllByRole('button', { name: /Thêm sản phẩm/i })[0]!);
    fireEvent.change(screen.getByLabelText(/Tên sản phẩm/i), {
      target: { value: 'Serum mới' },
    });
    const imageInput = screen.getByLabelText('Chọn ảnh sản phẩm', { selector: 'input' });
    const imgFile = new File(['jpeg'], 'serum.jpg', { type: 'image/jpeg' });
    fireEvent.change(imageInput, { target: { files: [imgFile] } });

    const submitButtons = screen.getAllByRole('button', { name: /Thêm sản phẩm/i });
    fireEvent.click(submitButtons[submitButtons.length - 1]!);

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledTimes(1);
      expect(mockUploadImage).toHaveBeenCalledWith('cp-new', imgFile);
    });
  });

  it('CPR-UI-T04: imports Excel and displays partial import summary + row errors', async () => {
    mockList.mockResolvedValue(paged([]));
    const importResult: CareProductImportResultDto = {
      totalRows: 3,
      createdCount: 2,
      failedCount: 1,
      errors: [
        {
          rowNumber: 4,
          name: 'Serum trùng',
          code: 'care_product_exists',
          message: 'Tên sản phẩm bị trùng với danh mục hoặc dòng trước trong file.',
        },
      ],
    };
    mockImportExcel.mockResolvedValueOnce(importResult);

    renderView();
    await screen.findByText('Chưa có sản phẩm chăm sóc nào');

    fireEvent.click(screen.getAllByRole('button', { name: /Nhập Excel/i })[0]!);
    const fileInput = screen.getByLabelText(/Chọn file Excel/i);
    const excelFile = new File(['xlsx'], 'products.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    fireEvent.change(fileInput, { target: { files: [excelFile] } });
    fireEvent.click(screen.getByRole('button', { name: /^Nhập sản phẩm$/i }));

    await waitFor(() => {
      expect(screen.getByText('Chi tiết dòng lỗi:')).toBeInTheDocument();
      expect(screen.getByText(/Dòng 4/)).toBeInTheDocument();
      expect(screen.getByText(/Tên sản phẩm bị trùng/)).toBeInTheDocument();
    });
  });
});
