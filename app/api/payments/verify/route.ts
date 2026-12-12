import { NextRequest, NextResponse } from 'next/server';
import { dbService } from '@/lib/db/store';
import {
  fetchRazorpayPayment,
  isMockRazorpayMode,
  verifyBookingToken,
  verifyPaymentSignature,
} from '@/lib/razorpay';
import { revalidatePath } from 'next/cache';
import type { Booking } from '@/types';

export async function POST(req: NextRequest) {
  try {
    const {
      bookingId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      bookingToken,
    } = await req.json();

    if (!bookingId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json({ error: 'Missing required payment verification fields.' }, { status: 400 });
    }

    const isValid = verifyPaymentSignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid payment signature. Verification failed.' }, { status: 400 });
    }

    let booking = await dbService.getBookingById(bookingId);
    if (!booking && typeof bookingToken === 'string') {
      const verifiedToken = verifyBookingToken<{
        booking: Booking;
        orderId: string;
        amountPaise: number;
      }>(bookingToken);
      if (
        verifiedToken &&
        verifiedToken.booking?.id === bookingId &&
        verifiedToken.orderId === razorpayOrderId
      ) {
        booking = await dbService.ensureBookingExists(verifiedToken.booking);
      }
    }
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }

    // Idempotent check if already confirmed with this payment ID
    const alreadyPaidWithSameId = booking.payments?.some(
      (p) => p.razorpayPaymentId === razorpayPaymentId && p.status === 'PAID'
    );
    if (booking.status === 'CONFIRMED' && alreadyPaidWithSameId) {
      return NextResponse.json({ success: true, booking });
    }

    if (booking.status !== 'APPROVED_AWAITING_PAYMENT' && booking.status !== 'PENDING') {
      return NextResponse.json(
        { error: `Booking is not awaiting payment (current status: ${booking.status}).` },
        { status: 400 }
      );
    }

    if (
      booking.status === 'APPROVED_AWAITING_PAYMENT' &&
      booking.holdExpiresAt &&
      new Date(booking.holdExpiresAt).getTime() < Date.now()
    ) {
      await dbService.autoReleaseExpiredHolds();
      return NextResponse.json(
        { error: 'Payment hold window has expired. Please submit a new request.' },
        { status: 400 }
      );
    }

    // Verify order ownership & exact expected amount if order was recorded server-side
    const orderRecord = await dbService.getPaymentByOrderId(razorpayOrderId);
    if (orderRecord) {
      if (orderRecord.bookingId !== booking.id) {
        return NextResponse.json(
          { error: 'Order ID does not belong to this booking.' },
          { status: 400 }
        );
      }
      if (orderRecord.amountPaise !== booking.advanceAmountPaise) {
        return NextResponse.json(
          { error: 'Order amount mismatch against required booking advance.' },
          { status: 400 }
        );
      }
    }

    let verifiedMethod = 'RAZORPAY';
    let verifiedAmountPaise = booking.advanceAmountPaise;
    let rawGatewayPayload: Record<string, unknown> = {
      method: 'CHECKOUT_CALLBACK',
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
    };

    // In live mode, cross-check payment with Razorpay API when reachable
    if (!isMockRazorpayMode()) {
      try {
        const livePayment = await fetchRazorpayPayment(razorpayPaymentId);
        if (livePayment) {
          if (livePayment.order_id && livePayment.order_id !== razorpayOrderId) {
            return NextResponse.json(
              { error: 'Payment order_id mismatch with Razorpay.' },
              { status: 400 }
            );
          }
          if (Number(livePayment.amount) < booking.advanceAmountPaise) {
            return NextResponse.json(
              { error: 'Razorpay payment amount is less than required advance.' },
              { status: 400 }
            );
          }
          if (livePayment.currency && livePayment.currency !== 'INR') {
            return NextResponse.json(
              { error: 'Unsupported payment currency.' },
              { status: 400 }
            );
          }
          if (livePayment.status === 'failed') {
            await dbService.markPaymentFailed({
              bookingId: booking.id,
              razorpayOrderId,
              razorpayPaymentId,
              rawEvent: livePayment,
            });
            return NextResponse.json(
              { error: 'Razorpay reported this payment as failed.' },
              { status: 400 }
            );
          }
          verifiedAmountPaise = Number(livePayment.amount);
          verifiedMethod = livePayment.method ? `RAZORPAY_${String(livePayment.method).toUpperCase()}` : 'RAZORPAY';
          rawGatewayPayload = { ...rawGatewayPayload, gatewayPayment: livePayment };
        }
      } catch (fetchErr: any) {
        // If Razorpay explicitly returned HTTP 400/404 for unknown payment ID, reject;
        // if offline/network error, rely on HMAC-SHA256 + server order record validation.
        const statusCode = fetchErr?.statusCode;
        if (statusCode && statusCode >= 400 && statusCode < 500) {
          return NextResponse.json(
            { error: fetchErr?.error?.description || 'Razorpay could not validate this payment ID.' },
            { status: 400 }
          );
        }
        console.warn('[Razorpay] Could not fetch payment details over network, relying on verified HMAC signature:', fetchErr?.message);
      }
    }

    const res = await dbService.confirmPayment({
      bookingId,
      razorpayOrderId,
      razorpayPaymentId,
      amountPaise: verifiedAmountPaise,
      method: verifiedMethod,
      rawEvent: rawGatewayPayload,
    });

    if (!res.success) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }

    revalidatePath('/admin/payments');
    revalidatePath('/admin/bookings');
    revalidatePath('/availability');
    revalidatePath('/status');
    revalidatePath(`/pay/${booking.reference}`);

    return NextResponse.json({ success: true, booking: res.booking });
  } catch (err: any) {
    console.error('Error verifying payment:', err);
    return NextResponse.json({ error: err.message || 'Verification error' }, { status: 500 });
  }
}
