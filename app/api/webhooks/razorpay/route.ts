import { NextRequest, NextResponse } from 'next/server';
import { dbService } from '@/lib/db/store';
import { getRazorpayCredentials, verifyWebhookSignature } from '@/lib/razorpay';
import { revalidatePath } from 'next/cache';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature');
    const eventId = req.headers.get('x-razorpay-event-id');
    const { webhookSecret } = getRazorpayCredentials();

    if (webhookSecret && webhookSecret !== 'default_webhook_secret') {
      if (!signature || !verifyWebhookSignature(rawBody, signature)) {
        return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
      }
    }

    if (eventId) {
      const alreadyProcessed = await dbService.hasWebhookEventProcessed(eventId);
      if (alreadyProcessed) {
        return NextResponse.json({ status: 'ok', deduplicated: true });
      }
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event;

    if (event === 'payment.captured') {
      const paymentEntity = payload?.payload?.payment?.entity;
      if (paymentEntity) {
        const orderId = paymentEntity.order_id as string | undefined;
        const paymentId = paymentEntity.id as string | undefined;
        const amount = Number(paymentEntity.amount || 0);
        const notes = paymentEntity.notes || {};
        let bookingId = notes.bookingId as string | undefined;

        if (!bookingId && orderId) {
          const existingOrder = await dbService.getPaymentByOrderId(orderId);
          bookingId = existingOrder?.bookingId;
        }

        if (bookingId) {
          const method = paymentEntity.method
            ? `RAZORPAY_${String(paymentEntity.method).toUpperCase()}`
            : 'RAZORPAY';
          await dbService.confirmPayment({
            bookingId,
            razorpayOrderId: orderId,
            razorpayPaymentId: paymentId,
            amountPaise: amount,
            method,
            rawEvent: payload,
          });

          revalidatePath('/admin/payments');
          revalidatePath('/admin/bookings');
          revalidatePath('/availability');
          revalidatePath('/status');
        }
      }
    } else if (event === 'payment.failed') {
      const paymentEntity = payload?.payload?.payment?.entity;
      if (paymentEntity) {
        await dbService.markPaymentFailed({
          bookingId: paymentEntity.notes?.bookingId,
          razorpayOrderId: paymentEntity.order_id,
          razorpayPaymentId: paymentEntity.id,
          rawEvent: payload,
        });
      }
    }

    if (eventId && event) {
      await dbService.recordWebhookEvent(eventId, event);
    }

    return NextResponse.json({ status: 'ok' });
  } catch (err: any) {
    console.error('Webhook error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
