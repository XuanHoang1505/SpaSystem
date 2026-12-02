import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  availabilityQueryKeys,
  careQueryKeys,
  ordersQueryKeys,
  ownerAppointmentsQueryKeys,
  purchasesQueryKeys,
  reportsQueryKeys,
} from '@spa/api-client';
import type { AppointmentDetail, OwnerRescheduleAppointmentRequest } from '@spa/shared-types';
import { callOwnerAppointments } from '@/lib/api/appointments';

/** Every owner command can move an appointment or close its counter order: reload lists, details, slots and orders. */
export function invalidateOwnerAppointments(queryClient: QueryClient, includeFinance = false) {
  const keys = includeFinance
    ? [
        ownerAppointmentsQueryKeys.all,
        availabilityQueryKeys.all,
        ordersQueryKeys.all,
        purchasesQueryKeys.all,
        careQueryKeys.all,
        reportsQueryKeys.all,
      ]
    : [ownerAppointmentsQueryKeys.all, availabilityQueryKeys.all, ordersQueryKeys.all];
  return Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

/** Shared shape of owner appointment commands: write the returned detail, then reload either way. */
function useOwnerCommand<TVariables extends { id: string }>(
  run: (variables: TVariables) => Promise<AppointmentDetail>,
  includeFinance = false,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (detail, variables) =>
      queryClient.setQueryData(ownerAppointmentsQueryKeys.detail(variables.id), detail),
    onSettled: () => invalidateOwnerAppointments(queryClient, includeFinance),
  });
}

export function useConfirmAppointment() {
  return useOwnerCommand(({ id }: { id: string }) =>
    callOwnerAppointments((api) => api.confirm(id)),
  );
}

export function useOwnerReschedule() {
  return useOwnerCommand(({ id, body }: { id: string; body: OwnerRescheduleAppointmentRequest }) =>
    callOwnerAppointments((api) => api.reschedule(id, body)),
  );
}

export function useAssignAppointmentStaff() {
  return useOwnerCommand(({ id, staffMemberId }: { id: string; staffMemberId: string }) =>
    callOwnerAppointments((api) => api.assignStaff(id, staffMemberId)),
  );
}

export function useOwnerCancelAppointment() {
  return useOwnerCommand(({ id, reason }: { id: string; reason: string }) =>
    callOwnerAppointments((api) => api.cancel(id, reason)),
  );
}

export function useMarkNoShow() {
  return useOwnerCommand(({ id, note }: { id: string; note?: string }) =>
    callOwnerAppointments((api) => api.markNoShow(id, note)),
  );
}

export function useCollectCounterPayment() {
  return useOwnerCommand(
    ({ id }: { id: string }) => callOwnerAppointments((api) => api.collectPayment(id)),
    true,
  );
}
