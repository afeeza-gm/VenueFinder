import type { Metadata } from 'next';
import { dbService } from '@/lib/db/store';
import { getVenueZone, extractLocalityChip, formatImageUrl } from '@/lib/venue-utils';
import HeroSection from '@/components/HeroSection';
import VenuesExplorer from '@/components/VenuesExplorer';
import BookingStory from '@/components/BookingStory';
import HomeStatusTracker from '@/components/HomeStatusTracker';
import FaqSection from '@/components/FaqSection';
import PopularHubs from '@/components/PopularHubs';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Venuo — Your date, held. Community Halls in Dakshina Kannada',
  description:
    'Check real morning, evening, and full-day availability for community halls, samudaya bhavanas, and wedding auditoriums in Sullia, Puttur, Bantwal, and Mangalore.',
  alternates: {
    canonical: '/',
  },
};

const HOMEPAGE_FAQS = [
  {
    q: 'How do I book a community hall or marriage auditorium on Venuo?',
    a: 'Pick your date to check live morning, evening, and full-day availability across verified halls, then submit a booking request with ₹0 upfront.',
  },
  {
    q: 'How does the 48-hour slot hold and advance payment work?',
    a: 'Once the hall officer approves your request, your slot is locked exclusively for 48 hours while you complete the configured advance payment via Razorpay.',
  },
  {
    q: 'Are double-bookings prevented on popular wedding dates?',
    a: 'Yes. Once a slot is held or confirmed for a date, a unique active slot lock prevents any conflicting booking from reserving that same slot.',
  },
  {
    q: 'Can I cancel a booking or check my reservation status online?',
    a: 'Yes. Enter your booking reference (such as DK-20261028-101) and registered phone number on the tracker to monitor approvals, view the hold timer, pay your advance, or cancel under the hall refund policy.',
  },
];

const REGION_DEFS = [
  { id: 'ZONE_A', name: 'Sullia' },
  { id: 'ZONE_B', name: 'Puttur' },
  { id: 'ZONE_C', name: 'Bantwal' },
  { id: 'ZONE_D', name: 'Mangalore' },
];

export default async function HomePage() {
  const venues = await dbService.getHalls();
  const locations = Array.from(
    new Set(venues.map((v) => v.location).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const heroVenue =
    venues.find((v) => v.imageUrl?.includes('shoolin')) ||
    venues.find((v) => v.imageUrl?.startsWith('assets/') || v.imageUrl?.startsWith('/assets/')) ||
    venues[0] ||
    null;

  const totalCapacity = venues.reduce((acc, v) => acc + v.capacity, 0);

  const availableRegions = REGION_DEFS.map((r) => ({
    ...r,
    count: venues.filter((v) => getVenueZone(v).id === r.id).length,
  }));

  // Derive popular hubs strictly from actual venue localities in the DB (including real imageUrl for hover preview)
  const hubMap = new Map<
    string,
    {
      name: string;
      subtitle: string;
      filterLocality: string;
      filterRegion: string;
      imageUrl: string;
      venueName: string;
      capacity: number;
    }
  >();
  for (const v of venues) {
    const first = extractLocalityChip(v.location);
    const zone = getVenueZone(v);
    if (!first || hubMap.has(first.toLowerCase())) continue;
    hubMap.set(first.toLowerCase(), {
      name: first,
      subtitle: `${zone.title} · Up to ${v.capacity.toLocaleString('en-IN')} guests`,
      filterLocality: first,
      filterRegion: zone.id,
      imageUrl: formatImageUrl(v.imageUrl),
      venueName: v.name,
      capacity: v.capacity,
    });
  }
  const popularHubs = Array.from(hubMap.values()).slice(0, 8);

  const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://venuo.in').replace(/\/$/, '');
  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Verified Community Venues & Auditoriums in Dakshina Kannada',
    numberOfItems: venues.length,
    itemListElement: venues.map((venue, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: venue.name,
      url: `${siteUrl}/venues/${venue.id}`,
    })),
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: HOMEPAGE_FAQS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };

  return (
    <div className="bg-white text-ink overflow-x-clip">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <HeroSection
        heroVenue={heroVenue}
        venueCount={venues.length}
        totalCapacity={totalCapacity}
        localityCount={locations.length}
        allVenueIds={venues.map((v) => v.id)}
        availableRegions={availableRegions}
      />

      <VenuesExplorer venues={venues} locations={locations} />

      <BookingStory />

      <HomeStatusTracker />

      <FaqSection items={HOMEPAGE_FAQS} />

      {popularHubs.length > 0 && <PopularHubs hubs={popularHubs} />}
    </div>
  );
}
