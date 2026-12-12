import { NextRequest, NextResponse } from 'next/server';
import { dbService } from '@/lib/db/store';
import {
  createRazorpayOrder,
  getRazorpayCredentials,
  isMockRazorpayMode,
  signBookingToken,
} from '@/lib/razorpay';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const reference = typeof body?.reference === 'string' ? body.reference.trim() : '';
    const bookingRequest = body?.bookingRequest;

    let booking = reference ? await dbService.getBookingByReference(reference) : null;

    if (!booking && bookingRequest && typeof bookingRequest === 'object') {
      const created = await dbService.createBookingRequest({
        hallId: bookingRequest.hallId,
        slotId: String(bookingRequest.slotId || ''),
        eventDate: String(bookingRequest.eventDate || ''),
        applicantName: String(bookingRequest.applicantName || ''),
        applicantPhone: String(bookingRequest.applicantPhone || ''),
        applicantEmail: String(bookingRequest.applicantEmail || ''),
        organisation: bookingRequest.organisation ? String(bookingRequest.organisation) : undefined,
        eventType: String(bookingRequest.eventType || ''),
        guestCount: Number(bookingRequest.guestCount || 0),
        notes: bookingRequest.notes ? String(bookingRequest.notes) : undefined,
      });
      if (!created.success || !created.booking) {
        return NextResponse.json(
          { error: created.error || 'Could not create booking for payment.' },
          { status: 400 }
        );
      }
      booking = created.booking;
    }

    if (!booking) {
      return NextResponse.json(
        { error: reference ? 'Booking not found.' : 'Booking reference or booking details are required.' },
        { status: reference ? 404 : 400 }
      );
    }

    if (booking.status === 'CONFIRMED') {
      const paidPayment = booking.payments?.find((p) => p.status === 'PAID');
      return NextResponse.json({
        alreadyPaid: true,
        orderId: paidPayment?.razorpayOrderId || '',
        paymentId: paidPayment?.razorpayPaymentId || paidPayment?.id || '',
        amountPaise: paidPayment?.amountPaise || booking.advanceAmountPaise,
        currency: 'INR',
        booking,
      });
    }

    if (booking.status !== 'APPROVED_AWAITING_PAYMENT' && booking.status !== 'PENDING') {
      return NextResponse.json(
        { error: `Booking cannot be paid for. Current status: ${booking.status}` },
        { status: 400 }
      );
    }

    if (booking.status === 'PENDING') {
      const avail = await dbService.getAvailability(booking.eventDate, booking.hallId);
      const targetSlot = avail.slots.find((s) => s.slot.id === booking.slotId);
      if (!targetSlot || !targetSlot.isAvailable) {
        return NextResponse.json(
          { error: `Selected slot is no longer available (${targetSlot?.statusReason || 'Unavailable'}).` },
          { status: 409 }
        );
      }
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

    const amountPaise = Math.round(Number(booking.advanceAmountPaise || 0));
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return NextResponse.json(
        { error: 'Advance amount due must be at least ₹1 (100 paise) to process via Razorpay.' },
        { status: 400 }
      );
    }

    const order = await createRazorpayOrder({
      amountPaise,
      currency: 'INR',
      receipt: booking.reference,
      notes: {
        bookingId: booking.id,
        reference: booking.reference,
        hallId: booking.hallId,
        applicantName: booking.applicantName,
      },
    });

    await dbService.recordOrderCreated({
      bookingId: booking.id,
      razorpayOrderId: order.id,
      amountPaise,
    });

    const { keyId } = getRazorpayCredentials();
    const bookingToken = signBookingToken({
      booking,
      orderId: order.id,
      amountPaise,
    });

    return NextResponse.json({
      orderId: order.id,
      amountPaise,
      currency: 'INR',
      keyId,
      isMockMode: isMockRazorpayMode(),
      booking,
      bookingToken,
    });
  } catch (err: any) {
    console.error('Error in create-order route:', err);
    return NextResponse.json(
      { error: err?.error?.description || err.message || 'Server error creating Razorpay order' },
      { status: 500 }
    );
  }
}
