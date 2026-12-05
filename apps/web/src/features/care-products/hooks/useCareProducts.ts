import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { careProductsQueryKeys } from '@spa/api-client';
import type { CareProductListParams } from '@spa/shared-types';
import { callCareProducts } from '@/lib/api/careProducts';

export function useCareProductsList(params: CareProductListParams) {
  return useQuery({
    queryKey: careProductsQueryKeys.list(params),
    queryFn: ({ signal }) => callCareProducts((api) => api.list(params, signal)),
    placeholderData: keepPreviousData,
  });
}

export function useCareProductPicker(params: CareProductListParams, enabled = true) {
  return useQuery({
    queryKey: careProductsQueryKeys.picker(params),
    queryFn: ({ signal }) => callCareProducts((api) => api.list(params, signal)),
    enabled,
    placeholderData: keepPreviousData,
  });
}
