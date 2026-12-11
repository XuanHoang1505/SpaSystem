import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { careQueryKeys } from '@spa/api-client';
import type { SaveAppointmentProductsRequest } from '@spa/shared-types';
import { callCare } from '@/lib/api/care';

export function useAppointmentProducts(appointmentId: string) {
  return useQuery({
    queryKey: careQueryKeys.appointmentProducts(appointmentId),
    queryFn: ({ signal }) => callCare((api) => api.getAppointmentProducts(appointmentId, signal)),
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
