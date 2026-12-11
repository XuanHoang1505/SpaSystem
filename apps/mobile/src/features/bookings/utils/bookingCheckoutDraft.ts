import type { BookNowRequest, OrderPaymentMethod } from '@spa/shared-types';
import { createIdempotencyKey } from './bookingHelpers';

interface BookingCheckoutDraft {
  promotionCode: string | null;
  paymentMethod: OrderPaymentMethod;
  attempt?: { payload: string; key: string };
}

// Keep the active booking across the slot picker and a sign-in round trip.
let active: { userId: string; flowId: string; draft: BookingCheckoutDraft } | undefined;

export function getBookingCheckoutDraft(userId: string, flowId: string): BookingCheckoutDraft {
  if (active?.userId !== userId || active.flowId !== flowId) {
    active = { userId, flowId, draft: { promotionCode: null, paymentMethod: 'vnpay' } };
  }
  return active.draft;
}

export function bookingAttemptKey(draft: BookingCheckoutDraft, body: BookNowRequest): string {
  const payload = JSON.stringify(body);
  if (draft.attempt?.payload !== payload) {
    draft.attempt = { payload, key: createIdempotencyKey() };
  }
  return draft.attempt.key;
}
