import type { Metadata } from 'next';
import { dbService } from '@/lib/db/store';
import AvailabilityView from './AvailabilityView';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Real-Time Hall Availability & Slot Calendar',
  description:
    'Check real-time morning, evening, and full-day slot availability for community halls across Dakshina Kannada.',
  alternates: { canonical: '/availability' },
};

export default async function AvailabilityPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolved = await searchParams;
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const todayStr = now.toISOString().split('T')[0];

  const venues = await dbService.getHalls();
  const selectedVenueId =
    typeof resolved?.venueId === 'string' && venues.some((v) => v.id === resolved.venueId)
      ? resolved.venueId
      : venues[0]?.id || '';

  const [calendar, initialDayAvailability] = selectedVenueId
    ? await Promise.all([
        dbService.getMonthlyCalendar(year, month, selectedVenueId),
        dbService.getAvailability(todayStr, selectedVenueId),
      ])
    : [[], { date: todayStr, hallId: '', status: 'AVAILABLE', slots: [] }];

  return (
    <AvailabilityView
      venues={venues}
      initialVenueId={selectedVenueId}
      initialYear={year}
      initialMonth={month}
      initialCalendar={calendar}
      initialDayAvailability={initialDayAvailability}
    />
  );
}
