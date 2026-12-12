import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { dbService } from '@/lib/db/store';
import {
  fetchRazorpayOrderPayments,
  isMockRazorpayMode,
  verifyBookingToken,
} from '@/lib/razorpay';
import type { Booking } from '@/types';

/**
 * Checks whether a Razorpay order already has a captured or authorized payment
 * (handles cases where Checkout modal.ondismiss fires after UPI/redirect completion).
 */
export async function POST(req: NextRequest) {
  try {
    const { bookingId, razorpayOrderId, bookingToken } = await req.json();

    if (!bookingId || !razorpayOrderId) {
      return NextResponse.json(
        { paid: false, error: 'Missing bookingId or razorpayOrderId.' },
        { status: 400 }
      );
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
      return NextResponse.json({ paid: false, error: 'Booking not found.' }, { status: 404 });
    }

    const existingPaid = booking.payments?.find((p) => p.status === 'PAID');
    if (booking.status === 'CONFIRMED' && existingPaid) {
      return NextResponse.json({
        paid: true,
        paymentId: existingPaid.razorpayPaymentId || existingPaid.id,
        orderId: existingPaid.razorpayOrderId || razorpayOrderId,
        method: existingPaid.method || 'RAZORPAY',
        booking,
      });
    }

    if (isMockRazorpayMode()) {
      return NextResponse.json({ paid: false });
    }

    const orderPayments = await fetchRazorpayOrderPayments(razorpayOrderId);
    const items = orderPayments?.items || [];
    const successfulPayment = items.find(
      (p) =>
        (p.status === 'captured' || p.status === 'authorized') &&
        Number(p.amount) >= booking.advanceAmountPaise
    );

    if (!successfulPayment) {
      return NextResponse.json({ paid: false });
    }

    const method = successfulPayment.method
      ? `RAZORPAY_${String(successfulPayment.method).toUpperCase()}`
      : 'RAZORPAY';

    const confirmRes = await dbService.confirmPayment({
      bookingId: booking.id,
      razorpayOrderId,
      razorpayPaymentId: successfulPayment.id,
      amountPaise: Number(successfulPayment.amount),
      method,
      rawEvent: { source: 'ORDER_STATUS_RECONCILE', payment: successfulPayment },
    });

    if (!confirmRes.success) {
      return NextResponse.json({ paid: false, error: confirmRes.error }, { status: 400 });
    }

    revalidatePath('/admin/payments');
    revalidatePath('/admin/bookings');
    revalidatePath('/availability');
    revalidatePath('/status');
    revalidatePath(`/pay/${booking.reference}`);

    return NextResponse.json({
      paid: true,
      paymentId: successfulPayment.id,
      orderId: razorpayOrderId,
      method,
      booking: confirmRes.booking || booking,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to check order payment status.';
    console.error('Error in check-order route:', err);
    return NextResponse.json({ paid: false, error: message }, { status: 500 });
  }
}
