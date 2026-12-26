import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { dbService } from '@/lib/db/store';
import PaymentView from './PaymentView';

export const metadata: Metadata = {
  title: 'Secure Advance Payment',
  description: 'Complete your reservation advance fee securely via Razorpay.',
  robots: { index: false, follow: false },
};

export default async function PaymentPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  if (!reference) notFound();

  const booking = await dbService.getBookingByReference(reference);
  if (!booking) notFound();

  const venue = await dbService.getHall(booking.hallId);

  if (booking.status === 'CONFIRMED') {
    redirect(`/status?reference=${booking.reference}&phone=${booking.applicantPhone}`);
  }

  return (
    <div className="bg-white text-ink py-10 md:py-16">
      <div className="venuo-container">
        <PaymentView
          booking={booking}
          venueName={venue?.name || 'Community Hall'}
          venueLocation={venue?.location}
        />
      </div>
    </div>
  );
}
