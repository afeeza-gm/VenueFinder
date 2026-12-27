import type { Metadata } from 'next';
import { dbService } from '@/lib/db/store';
import BookingForm from './BookingForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Book a Community Hall Online',
  description:
    'Reserve verified community halls and marriage auditoriums in Dakshina Kannada with instant Razorpay advance payment.',
  alternates: { canonical: '/book' },
};

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedSearchParams = await searchParams;
  const venues = await dbService.getHalls();

  const preselectedVenueId =
    typeof resolvedSearchParams?.venueId === 'string' &&
    venues.some((v) => v.id === resolvedSearchParams.venueId)
      ? resolvedSearchParams.venueId
      : venues[0]?.id || '';

  const preselectedDate =
    typeof resolvedSearchParams?.date === 'string' ? resolvedSearchParams.date : undefined;
  const preselectedSlotId =
    typeof resolvedSearchParams?.slotId === 'string' ? resolvedSearchParams.slotId : undefined;

  return (
    <div className="bg-white text-ink py-10 md:py-16">
      <div className="venuo-container space-y-8">
        <div className="text-center max-w-xl mx-auto">
          <h1 className="type-section text-ink">Book a hall</h1>
          <p className="mt-3 text-[17px] text-grey">
            Pick your hall, date, and slot, then confirm your advance via Razorpay.
          </p>
        </div>

        <BookingForm
          venues={venues}
          initialVenueId={preselectedVenueId}
          preselectedDate={preselectedDate}
          preselectedSlotId={preselectedSlotId}
        />
      </div>
    </div>
  );
}
