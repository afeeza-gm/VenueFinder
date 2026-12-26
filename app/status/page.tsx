import type { Metadata } from 'next';
import StatusTracker from './StatusTracker';

export const metadata: Metadata = {
  title: 'Track Reservation Status & Pay Advance',
  description:
    'Track your community hall booking request, check officer approval status, view the 48-hour hold timer, and pay your advance via Razorpay.',
  alternates: { canonical: '/status' },
};

export default async function StatusPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolved = await searchParams;
  const initialReference = typeof resolved?.reference === 'string' ? resolved.reference : undefined;
  const initialPhone = typeof resolved?.phone === 'string' ? resolved.phone : undefined;

  return (
    <div className="bg-white text-ink py-10 md:py-16">
      <div className="venuo-container max-w-4xl space-y-10">
        <div className="text-center max-w-xl mx-auto">
          <h1 className="type-section text-ink">Check status</h1>
          <p className="mt-3 text-[17px] text-grey">
            Enter your booking reference and phone number to view approvals, hold timer, or pay your advance.
          </p>
        </div>

        <StatusTracker
          initialReference={initialReference}
          initialPhone={initialPhone}
        />
      </div>
    </div>
  );
}
