import type {
  ApiResponse,
  AppointmentDetail,
  AppointmentListItem,
  AppointmentListParams,
  OwnerRescheduleAppointmentRequest,
  BookAppointmentRequest,
  BookNowRequest,
  BookNowResult,
  MyAppointment,
  MyAppointmentListItem,
  MyAppointmentListParams,
  PagedResponse,
  RescheduleAppointmentRequest,
} from '@spa/shared-types';
import type { ApiClient } from './index';

const base = '/api/v1/me/appointments';

/** Error codes of the customer appointment endpoints (docs/specs/bookings.md); branch on these, never on the message. */
export const appointmentErrorCodes = {
  slotUnavailable: 'slot_unavailable',
  customerBusy: 'customer_busy',
  outsideWorkSchedule: 'outside_work_schedule',
  appointmentInPast: 'appointment_in_past',
  slotTooSoon: 'slot_too_soon',
  staffNotQualified: 'staff_not_qualified',
  staffNotFound: 'staff_not_found',
  sessionTooEarly: 'session_too_early',
  sessionTooLate: 'session_too_late',
  entitlementNotEligible: 'entitlement_not_eligible',
  entitlementNotFound: 'entitlement_not_found',
  treatmentSessionNotFound: 'treatment_session_not_found',
  serviceNotFound: 'service_not_found',
  appointmentNotFound: 'appointment_not_found',
  changeWindowPassed: 'change_window_passed',
  appointmentStatusInvalid: 'appointment_status_invalid',
  promotionInvalid: 'promotion_invalid',
  promotionNotApplicable: 'promotion_not_applicable',
  orderAmountTooSmall: 'order_amount_too_small',
  validationError: 'validation_error',
  staffNotOnShift: 'staff_not_on_shift',
  staffBusy: 'staff_busy',
  noShowTooEarly: 'no_show_too_early',
  appointmentNotAssigned: 'appointment_not_assigned',
  orderTotalChanged: 'order_total_changed',
  idempotencyConflict: 'idempotency_conflict',
  counterPaymentUnavailable: 'counter_payment_unavailable',
  appointmentPaymentRequired: 'appointment_payment_required',
  orderNotPayable: 'order_not_payable',
} as const;

/** UC-SPA-15, 16: the signed-in customer's appointments. */
export class AppointmentsApi {
  constructor(private readonly client: ApiClient) {}

  list(params: MyAppointmentListParams, signal?: AbortSignal) {
    return this.client.get<ApiResponse<PagedResponse<MyAppointmentListItem>>>(base, {
      query: { ...params },
      signal,
    });
  }

  get(id: string, signal?: AbortSignal) {
    return this.client.get<ApiResponse<MyAppointment>>(`${base}/${encodeURIComponent(id)}`, {
      signal,
    });
  }

  /** Holds the slot and creates its order; the same key returns the earlier result (BR-ORD-08). */
  bookNow(body: BookNowRequest, idempotencyKey: string) {
    return this.client.post<BookNowRequest, ApiResponse<BookNowResult>>(`${base}/book-now`, body, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  book(body: BookAppointmentRequest) {
    return this.client.post<BookAppointmentRequest, ApiResponse<MyAppointment>>(base, body);
  }

  reschedule(id: string, body: RescheduleAppointmentRequest) {
    return this.client.post<RescheduleAppointmentRequest, ApiResponse<MyAppointment>>(
      `${base}/${encodeURIComponent(id)}/reschedule`,
      body,
    );
  }

  cancel(id: string, reason: string) {
    return this.client.post<{ reason: string }, ApiResponse<MyAppointment>>(
      `${base}/${encodeURIComponent(id)}/cancel`,
      { reason },
    );
  }
}

export const appointmentsQueryKeys = {
  all: ['appointments'] as const,
  list: (params: MyAppointmentListParams) => ['appointments', 'list', params] as const,
  detail: (id: string) => ['appointments', 'detail', id] as const,
};

const ownerBase = '/api/v1/appointments';
const ownerPath = (id: string, command?: string) =>
  `${ownerBase}/${encodeURIComponent(id)}${command ? `/${command}` : ''}`;

/** UC-SPA-17: the owner's view of every appointment and the five owner commands. */
export class OwnerAppointmentsApi {
  collectPayment(id: string) {
    return this.client.post<undefined, ApiResponse<AppointmentDetail>>(
      `/api/v1/appointments/${encodeURIComponent(id)}/collect-payment`, undefined,
    );
  }

  constructor(private readonly client: ApiClient) {}

  list(params: AppointmentListParams, signal?: AbortSignal) {
    return this.client.get<ApiResponse<PagedResponse<AppointmentListItem>>>(ownerBase, {
      query: { ...params },
      signal,
    });
  }

  get(id: string, signal?: AbortSignal) {
    return this.client.get<ApiResponse<AppointmentDetail>>(ownerPath(id), { signal });
  }

  confirm(id: string) {
    return this.client.post<Record<string, never>, ApiResponse<AppointmentDetail>>(
      ownerPath(id, 'confirm'),
      {},
    );
  }

  reschedule(id: string, body: OwnerRescheduleAppointmentRequest) {
    return this.client.post<OwnerRescheduleAppointmentRequest, ApiResponse<AppointmentDetail>>(
      ownerPath(id, 'reschedule'),
      body,
    );
  }

  assignStaff(id: string, staffMemberId: string) {
    return this.client.post<{ staffMemberId: string }, ApiResponse<AppointmentDetail>>(
      ownerPath(id, 'assign-staff'),
      { staffMemberId },
    );
  }

  cancel(id: string, reason: string) {
    return this.client.post<{ reason: string }, ApiResponse<AppointmentDetail>>(
      ownerPath(id, 'cancel'),
      { reason },
    );
  }

  /** BR-BKG-08: only a confirmed appointment whose start time has passed (the backend decides). */
  markNoShow(id: string, note?: string) {
    return this.client.post<{ note?: string }, ApiResponse<AppointmentDetail>>(
      ownerPath(id, 'no-show'),
      note ? { note } : {},
    );
  }
}

export const ownerAppointmentsQueryKeys = {
  all: ['owner-appointments'] as const,
  list: (params: AppointmentListParams) => ['owner-appointments', 'list', params] as const,
  detail: (id: string) => ['owner-appointments', 'detail', id] as const,
};
