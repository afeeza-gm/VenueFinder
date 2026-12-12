import type { Booking } from '@/types';

interface RazorpayErrorEvent {
  error?: {
    description?: string;
    reason?: string;
  };
}

interface RazorpayCheckoutInstance {
  open(): void;
  on(event: 'payment.failed', handler: (resp: RazorpayErrorEvent) => void): void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayCheckoutInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

export interface RazorpaySuccessResult {
  paymentId: string;
  orderId: string;
  method: string;
  amountPaise: number;
  booking: Booking;
}

export class RazorpayCancelledError extends Error {
  constructor(message = 'Payment was cancelled before completion.') {
    super(message);
    this.name = 'RazorpayCancelledError';
  }
}

/**
 * Ensures the Razorpay Checkout SDK script is loaded in the browser.
 */
export function loadRazorpaySdk(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout can only run in the browser.'));
  }
  if (window.Razorpay) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );

    if (existing) {
      if (window.Razorpay) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Failed to load Razorpay payment gateway. Please check your connection.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('Failed to load Razorpay payment gateway. Please check your connection.'));
    document.body.appendChild(script);
  });
}

const lastOrderByBookingId = new Map<
  string,
  { orderId: string; bookingToken?: string; amountPaise: number }
>();

async function checkExistingOrderPayment(params: {
  bookingId: string;
  orderId: string;
  bookingToken?: string;
  amountPaise: number;
}): Promise<RazorpaySuccessResult | null> {
  try {
    const checkRes = await fetch('/api/payments/check-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingId: params.bookingId,
        razorpayOrderId: params.orderId,
        bookingToken: params.bookingToken,
      }),
    });
    if (!checkRes.ok) return null;
    const checkData = await checkRes.json();
    if (checkData?.paid && checkData?.booking) {
      return {
        paymentId: checkData.paymentId,
        orderId: checkData.orderId || params.orderId,
        method: checkData.method || 'RAZORPAY_GATEWAY',
        amountPaise: params.amountPaise,
        booking: checkData.booking,
      };
    }
  } catch {
    // Ignore transient errors and allow normal flow
  }
  return null;
}

export interface RazorpayBookingRequest {
  hallId?: string;
  slotId: string;
  eventDate: string;
  applicantName: string;
  applicantPhone: string;
  applicantEmail: string;
  organisation?: string;
  eventType: string;
  guestCount: number;
  notes?: string;
}

/**
 * Creates (or reuses) a booking + Razorpay order on the server, opens Razorpay Checkout
 * (or runs mock flow only when explicitly requested in mock mode), and verifies the payment signature.
 */
export async function executeRazorpayPayment(params: {
  reference?: string;
  bookingId?: string;
  bookingRequest?: RazorpayBookingRequest;
  venueName: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  simulate?: boolean;
  onBookingCreated?: (booking: Booking) => void;
  onStatusChange?: (status: 'creating_order' | 'opening_checkout' | 'verifying') => void;
}): Promise<RazorpaySuccessResult> {
  if (params.bookingId) {
    const previousOrder = lastOrderByBookingId.get(params.bookingId);
    if (previousOrder) {
      params.onStatusChange?.('verifying');
      const existingPaid = await checkExistingOrderPayment({
        bookingId: params.bookingId,
        orderId: previousOrder.orderId,
        bookingToken: previousOrder.bookingToken,
        amountPaise: previousOrder.amountPaise,
      });
      if (existingPaid) {
        return existingPaid;
      }
    }
  }

  params.onStatusChange?.('creating_order');

  const orderRes = await fetch('/api/payments/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      reference: params.reference,
      bookingRequest: params.bookingRequest,
    }),
  });

  const orderData = await orderRes.json();
  if (!orderRes.ok) {
    throw new Error(orderData.error || 'Failed to initialize Razorpay payment order.');
  }

  const resolvedBooking: Booking | undefined = orderData.booking;
  const resolvedBookingId = resolvedBooking?.id || params.bookingId || '';
  const resolvedReference = resolvedBooking?.reference || params.reference || '';
  const bookingToken: string | undefined = orderData.bookingToken;

  if (resolvedBooking) {
    params.onBookingCreated?.(resolvedBooking);
  }

  if (orderData.alreadyPaid && resolvedBooking) {
    return {
      paymentId: orderData.paymentId || resolvedBooking.payments?.find((p) => p.status === 'PAID')?.razorpayPaymentId || resolvedBooking.reference,
      orderId: orderData.orderId || '',
      method: 'RAZORPAY_GATEWAY',
      amountPaise: orderData.amountPaise || resolvedBooking.advanceAmountPaise,
      booking: resolvedBooking,
    };
  }

  if (resolvedBookingId && orderData.orderId) {
    lastOrderByBookingId.set(resolvedBookingId, {
      orderId: orderData.orderId,
      bookingToken,
      amountPaise: orderData.amountPaise,
    });
  }

  const isMockMode = Boolean(orderData.isMockMode || orderData.keyId === 'rzp_test_default_key');

  if (params.simulate && isMockMode) {
    params.onStatusChange?.('verifying');
    const mockPaymentId = `pay_mock_${Date.now()}`;
    const mockSignature = `mock_sig_${Date.now()}`;

    const verifyRes = await fetch('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookingId: resolvedBookingId,
        razorpayOrderId: orderData.orderId,
        razorpayPaymentId: mockPaymentId,
        razorpaySignature: mockSignature,
        bookingToken,
      }),
    });

    const verifyData = await verifyRes.json();
    if (!verifyRes.ok) {
      throw new Error(verifyData.error || 'Payment verification failed.');
    }

    return {
      paymentId: mockPaymentId,
      orderId: orderData.orderId,
      method: 'TEST_SIMULATOR',
      amountPaise: orderData.amountPaise,
      booking: verifyData.booking,
    };
  }

  await loadRazorpaySdk();
  if (!window.Razorpay) {
    throw new Error('Razorpay payment gateway SDK did not initialize. Please try again.');
  }

  params.onStatusChange?.('opening_checkout');

  return new Promise<RazorpaySuccessResult>((resolve, reject) => {
    let settled = false;
    let handlerInvoked = false;
    let paymentFailed = false;
    const settleResolve = (val: RazorpaySuccessResult) => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };
    const settleReject = (err: Error) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    const options = {
      key: orderData.keyId,
      amount: orderData.amountPaise,
      currency: orderData.currency,
      name: params.venueName,
      description: `Advance Reservation Fee - ${resolvedReference}`,
      image: `${window.location.origin}/logo.webp`,
      order_id: orderData.orderId,
      prefill: {
        name: params.applicantName,
        email: params.applicantEmail,
        contact: params.applicantPhone,
      },
      notes: {
        reference: resolvedReference,
        bookingId: resolvedBookingId,
      },
      theme: {
        color: '#B9684D',
      },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        handlerInvoked = true;
        try {
          params.onStatusChange?.('verifying');
          const verifyRes = await fetch('/api/payments/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bookingId: resolvedBookingId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              bookingToken,
            }),
          });

          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            settleReject(new Error(verifyData.error || 'Payment signature verification failed.'));
            return;
          }

          settleResolve({
            paymentId: response.razorpay_payment_id,
            orderId: response.razorpay_order_id,
            method: 'RAZORPAY_GATEWAY',
            amountPaise: orderData.amountPaise,
            booking: verifyData.booking,
          });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Error verifying payment with server.';
          settleReject(new Error(message));
        }
      },
      modal: {
        backdropclose: false,
        ondismiss: () => {
          setTimeout(async () => {
            if (settled || handlerInvoked || paymentFailed) return;
            params.onStatusChange?.('verifying');
            const reconciled = await checkExistingOrderPayment({
              bookingId: resolvedBookingId,
              orderId: orderData.orderId,
              bookingToken,
              amountPaise: orderData.amountPaise,
            });
            if (settled || handlerInvoked) return;
            if (reconciled) {
              settleResolve(reconciled);
              return;
            }
            settleReject(new RazorpayCancelledError());
          }, 700);
        },
      },
    };

    const RazorpaySdk = window.Razorpay!;
    const rzp = new RazorpaySdk(options);
    rzp.on('payment.failed', (resp: RazorpayErrorEvent) => {
      paymentFailed = true;
      const desc = resp?.error?.description || resp?.error?.reason || 'Transaction unsuccessful';
      settleReject(new Error(`Payment failed: ${desc}`));
    });
    rzp.open();
  });
}
