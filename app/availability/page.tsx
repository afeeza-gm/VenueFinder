import type { Metadata } from 'next';
import { dbService } from '@/lib/db/store';
import AvailabilityView from './AvailabilityView';

export const metadata: Metadata = {
  title: 'Real-Time Hall Availability & Slot Calendar',
  description:
    'Check real-time morning, evening, and full-day slot availability and maintenance calendars for community halls across Sullia, Puttur, Bantwal, and Mangalore.',
  keywords: [
    'hall availability calendar',
    'marriage hall dates dakshina kannada',
    'auditorium slot check sullia puttur mangalore',
    'community hall booking calendar',
    'venuo availability',
  ],
  alternates: {
    canonical: '/availability',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'Real-Time Hall Availability & Slot Calendar | Venuo',
    description:
      'Check real-time morning, evening, and full-day slot availability and maintenance calendars for all community halls across Dakshina Kannada.',
    url: '/availability',
    siteName: 'Venuo',
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: '/assets/images/sullia_navoor_ansariya_auditorium.jpg',
        width: 1200,
        height: 630,
        alt: 'Venuo Real-Time Hall Availability Calendar',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Real-Time Hall Availability & Slot Calendar | Venuo',
    description:
      'Inspect live slot availability for community halls and marriage mandapams across Dakshina Kannada.',
    images: ['/assets/images/sullia_navoor_ansariya_auditorium.jpg'],
  },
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
      : venues[0]?.id || 'hall-1';

  const [calendar, initialDayAvailability] = await Promise.all([
    dbService.getMonthlyCalendar(year, month, selectedVenueId),
    dbService.getAvailability(todayStr, selectedVenueId),
  ]);

  const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://venuo.in').replace(/\/$/, '');
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Availability Calendar', item: `${siteUrl}/availability` },
    ],
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <div>
        <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight">
          Public Availability & Slot Calendar
        </h1>
        <p className="text-sm text-neutral-600 mt-1 max-w-2xl">
          Select any community hall or auditorium by location to inspect real-time morning, evening, and full-day slot reservations.
        </p>
      </div>

      <AvailabilityView
        venues={venues}
        initialVenueId={selectedVenueId}
        initialYear={year}
        initialMonth={month}
        initialCalendar={calendar}
        initialDayAvailability={initialDayAvailability}
      />
    </div>
  );
}
