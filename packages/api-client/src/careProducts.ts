import type {
  ApiResponse,
  CareProductDto,
  CareProductImportResultDto,
  CareProductListParams,
  CatalogImageUploadResponse,
  CreateCareProductRequest,
  PagedResponse,
  UpdateCareProductRequest,
} from '@spa/shared-types';
import type { ApiClient, QueryValue } from './index';

const base = '/api/v1/care-products';

function asQuery(params: CareProductListParams = {}): Record<string, QueryValue> {
  return {
    pageNumber: params.pageNumber,
    pageSize: params.pageSize,
    search: params.search,
    sortBy: params.sortBy,
    sortDirection: params.sortDirection,
    category: params.category,
    status: params.status,
  };
}

/** Error codes of UC-SPA-35 care-products endpoints (docs/specs/care-products.md). */
export const careProductErrorCodes = {
  notFound: 'care_product_not_found',
  exists: 'care_product_exists',
  inUse: 'care_product_in_use',
  inactive: 'care_product_inactive',
  fileRequired: 'file_required',
  fileTypeNotAllowed: 'file_type_not_allowed',
  fileTooLarge: 'file_too_large',
  storageError: 'storage_error',
  importFileInvalid: 'import_file_invalid',
  importFileTooLarge: 'import_file_too_large',
  importTooManyRows: 'import_too_many_rows',
  importEmpty: 'import_empty',
  validationError: 'validation_error',
} as const;

/** UC-SPA-35 care products catalog, image upload/delete and Excel batch import. */
export class CareProductsApi {
  constructor(private readonly client: ApiClient) {}

  list(params: CareProductListParams = {}, signal?: AbortSignal) {
    return this.client.get<ApiResponse<PagedResponse<CareProductDto>>>(base, {
      query: asQuery(params),
      signal,
    });
  }

  getById(id: string, signal?: AbortSignal) {
    return this.client.get<ApiResponse<CareProductDto>>(`${base}/${encodeURIComponent(id)}`, {
      signal,
    });
  }

  create(body: CreateCareProductRequest, signal?: AbortSignal) {
    return this.client.post<CreateCareProductRequest, ApiResponse<CareProductDto>>(base, body, {
      signal,
    });
  }

  update(id: string, body: UpdateCareProductRequest, signal?: AbortSignal) {
    return this.client.put<UpdateCareProductRequest, ApiResponse<CareProductDto>>(
      `${base}/${encodeURIComponent(id)}`,
      body,
      { signal },
    );
  }

  delete(id: string, signal?: AbortSignal) {
    return this.client.delete<void>(`${base}/${encodeURIComponent(id)}`, { signal });
  }

  uploadImage(id: string, file: File | Blob, signal?: AbortSignal) {
    const formData = new FormData();
    formData.append('file', file);
    return this.client.post<FormData, ApiResponse<CatalogImageUploadResponse>>(
      `${base}/${encodeURIComponent(id)}/image`,
      formData,
      { signal },
    );
  }

  deleteImage(id: string, signal?: AbortSignal) {
    return this.client.delete<void>(`${base}/${encodeURIComponent(id)}/image`, { signal });
  }

  downloadImportTemplate(signal?: AbortSignal) {
    return this.client.getBlob(`${base}/import-template`, { signal });
  }

  importExcel(file: File | Blob, signal?: AbortSignal) {
    const formData = new FormData();
    formData.append('file', file);
    return this.client.post<FormData, ApiResponse<CareProductImportResultDto>>(
      `${base}/import`,
      formData,
      { signal },
    );
  }
}

export const careProductsQueryKeys = {
  all: ['care-products'] as const,
  list: (params: CareProductListParams) => ['care-products', 'list', params] as const,
  picker: (params: CareProductListParams) => ['care-products', 'picker', params] as const,
  detail: (id: string) => ['care-products', 'detail', id] as const,
};
