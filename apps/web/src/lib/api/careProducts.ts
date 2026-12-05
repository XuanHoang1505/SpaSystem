import { CareProductsApi } from '@spa/api-client';
import type { ApiResponse } from '@spa/shared-types';
import { callApi, callBlobApi, callVoidApi } from './call';

export function callCareProducts<T>(
  call: (api: CareProductsApi) => Promise<ApiResponse<T>>,
): Promise<T> {
  return callApi((client) => new CareProductsApi(client), call);
}

export function callCareProductsVoid(call: (api: CareProductsApi) => Promise<void>): Promise<void> {
  return callVoidApi((client) => new CareProductsApi(client), call);
}

export function callCareProductsBlob(call: (api: CareProductsApi) => Promise<Blob>): Promise<Blob> {
  return callBlobApi((client) => new CareProductsApi(client), call);
}
