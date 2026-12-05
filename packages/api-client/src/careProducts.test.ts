import { describe, expect, it, vi } from 'vitest';
import { ApiClient, CareApi, CareProductsApi, careProductsQueryKeys, careQueryKeys } from './index';

function okJson(data: unknown, status = 200) {
  return new Response(
    JSON.stringify({ success: true, message: null, data, errors: [], traceId: 't-1' }),
    { status, headers: { 'Content-Type': 'application/json' } },
  );
}

describe('CareProductsApi and CareApi appointment products', () => {
  it('sends query params for list and handles CRUD', async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
      const url = String(input);
      if (init?.method === 'DELETE') return new Response(null, { status: 204 });
      if (url.includes('/import-template')) {
        return new Response(new Blob(['xlsx-bytes']), { status: 200 });
      }
      return okJson({
        items: [],
        pageNumber: 1,
        pageSize: 10,
        totalCount: 0,
        totalPages: 0,
        hasPreviousPage: false,
        hasNextPage: false,
      });
    });

    const client = new ApiClient('http://localhost:5000', { fetch: fetcher });
    const api = new CareProductsApi(client);

    await api.list({
      search: 'serum',
      category: 'serum',
      status: 'active',
      pageNumber: 2,
      pageSize: 20,
    });
    expect(String(fetcher.mock.calls[0]?.[0])).toBe(
      'http://localhost:5000/api/v1/care-products?pageNumber=2&pageSize=20&search=serum&category=serum&status=active',
    );

    await api.create({ name: 'Serum B5', brand: 'LRP', category: 'serum', description: null });
    expect(fetcher.mock.calls[1]?.[1]?.method).toBe('POST');

    await api.update('p-1', {
      name: 'Serum B5',
      brand: 'LRP',
      category: 'serum',
      description: null,
      isActive: false,
    });
    expect(String(fetcher.mock.calls[2]?.[0])).toBe(
      'http://localhost:5000/api/v1/care-products/p-1',
    );
    expect(fetcher.mock.calls[2]?.[1]?.method).toBe('PUT');

    await api.delete('p-1');
    expect(fetcher.mock.calls[3]?.[1]?.method).toBe('DELETE');

    const blob = await api.downloadImportTemplate();
    expect(blob).toBeInstanceOf(Blob);
    expect(String(fetcher.mock.calls[4]?.[0])).toBe(
      'http://localhost:5000/api/v1/care-products/import-template',
    );

    const imgFile = new Blob(['jpeg'], { type: 'image/jpeg' });
    await api.uploadImage('p-1', imgFile);
    expect(fetcher.mock.calls[5]?.[1]?.body).toBeInstanceOf(FormData);
    expect(String(fetcher.mock.calls[5]?.[0])).toBe(
      'http://localhost:5000/api/v1/care-products/p-1/image',
    );

    const excelFile = new Blob(['xlsx'], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await api.importExcel(excelFile);
    expect(fetcher.mock.calls[6]?.[1]?.body).toBeInstanceOf(FormData);
    expect(String(fetcher.mock.calls[6]?.[0])).toBe(
      'http://localhost:5000/api/v1/care-products/import',
    );
  });

  it('calls GET and PUT /appointments/{id}/products', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementation(async () =>
        okJson({ appointmentId: 'a-1', canEdit: true, editDeadlineDate: null, items: [] }),
      );
    const client = new ApiClient('http://localhost:5000', { fetch: fetcher });
    const careApi = new CareApi(client);

    await careApi.getAppointmentProducts('a-1');
    expect(String(fetcher.mock.calls[0]?.[0])).toBe(
      'http://localhost:5000/api/v1/appointments/a-1/products',
    );
    expect(fetcher.mock.calls[0]?.[1]?.method).toBe('GET');

    await careApi.saveAppointmentProducts('a-1', {
      products: [{ careProductId: 'p-1', note: 'Vùng chữ T' }],
    });
    expect(String(fetcher.mock.calls[1]?.[0])).toBe(
      'http://localhost:5000/api/v1/appointments/a-1/products',
    );
    expect(fetcher.mock.calls[1]?.[1]?.method).toBe('PUT');
    expect(careProductsQueryKeys.list({ pageNumber: 1 })).toEqual([
      'care-products',
      'list',
      { pageNumber: 1 },
    ]);
    expect(careQueryKeys.appointmentProducts('a-1')).toEqual(['care', 'products', 'a-1']);
  });
});
