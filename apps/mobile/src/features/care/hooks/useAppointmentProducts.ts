import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { careProductsQueryKeys, careQueryKeys } from '@spa/api-client';
import type { CareProductListParams, SaveAppointmentProductsRequest } from '@spa/shared-types';
import { callCare } from '@/lib/api/care';
import { callCareProducts } from '@/lib/api/careProducts';

export function useAppointmentProducts(appointmentId: string) {
  return useQuery({
    queryKey: careQueryKeys.appointmentProducts(appointmentId),
    queryFn: ({ signal }) => callCare((api) => api.getAppointmentProducts(appointmentId, signal)),
    enabled: Boolean(appointmentId),
  });
}

export function useSaveAppointmentProducts(appointmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SaveAppointmentProductsRequest) =>
      callCare((api) => api.saveAppointmentProducts(appointmentId, body)),
    onSuccess: (updated) => {
      queryClient.setQueryData(careQueryKeys.appointmentProducts(appointmentId), updated);
      void queryClient.invalidateQueries({ queryKey: careQueryKeys.appointment(appointmentId) });
      void queryClient.invalidateQueries({ queryKey: careQueryKeys.historyAll });
    },
  });
}

export function useCareProductPicker(params: CareProductListParams, enabled: boolean) {
  return useQuery({
    queryKey: careProductsQueryKeys.picker(params),
    queryFn: ({ signal }) => callCareProducts((api) => api.list(params, signal)),
    enabled,
  });
}
