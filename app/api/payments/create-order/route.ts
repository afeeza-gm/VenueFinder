import { NextRequest, NextResponse } from 'next/server';
import { dbService } from '@/lib/db/store';
import {
  createRazorpayOrder,
  getRazorpayCredentials,
  isMockRazorpayMode,
} from '@/lib/razorpay';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const reference = typeof body?.reference === 'string' ? body.reference.trim() : '';
    if (!reference) {
      return NextResponse.json({ error: 'Booking reference is required.' }, { status: 400 });
    }

    const booking = await dbService.getBookingByReference(reference);
    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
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

    return NextResponse.json({
      orderId: order.id,
      amountPaise,
      currency: 'INR',
      keyId,
      isMockMode: isMockRazorpayMode(),
      booking,
    });
  } catch (err: any) {
    console.error('Error in create-order route:', err);
    return NextResponse.json(
      { error: err?.error?.description || err.message || 'Server error creating Razorpay order' },
      { status: 500 }
    );
  }
}
