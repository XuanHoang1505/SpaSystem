import { CareProductsApi, careProductErrorCodes, careProductsQueryKeys } from '@spa/api-client';
import type { ApiResponse } from '@spa/shared-types';
import { getApiClient } from './session';

export function getCareProductsApi(): { api?: CareProductsApi; error?: string } {
  const { client, error } = getApiClient();
  return client ? { api: new CareProductsApi(client) } : { error };
}

export async function callCareProducts<T>(
  call: (api: CareProductsApi) => Promise<ApiResponse<T>>,
): Promise<T> {
  const { api, error } = getCareProductsApi();
  if (!api) throw new Error(error ?? 'Configuration Error');
  const response = await call(api);
  if (response.data === null || response.data === undefined) {
    throw new Error('Empty API response.');
  }
  return response.data;
}

export { careProductsQueryKeys, careProductErrorCodes };
