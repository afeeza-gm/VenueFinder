import type { Metadata } from 'next';
import Link from 'next/link';
import { dbService } from '@/lib/db/store';
import VenuesExplorer from '@/components/VenuesExplorer';
import {
  Sparkles,
  Calendar,
  CreditCard,
  CheckCircle2,
  ShieldCheck,
  Building2,
  Clock,
  ArrowRight,
  MapPin,
  Users,
  Search,
  Star,
  Shield,
  Award,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Community Halls & Marriage Auditoriums in Dakshina Kannada',
  description:
    'Browse verified community halls, samudaya bhavanas, and wedding auditoriums in Sullia, Puttur, Bantwal, and Mangalore. Check real-time slot availability and reserve online with zero double-bookings.',
  keywords: [
    'community halls dakshina kannada',
    'marriage halls sullia',
    'kalyana mantapa puttur',
    'wedding auditoriums mangalore',
    'samudaya bhavana bantwal',
    'online hall booking karnataka',
    'venuo',
  ],
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Venuo: Community Halls & Marriage Auditoriums in Dakshina Kannada',
    description:
      'Browse verified community halls, samudaya bhavanas, and cultural auditoriums across Sullia, Puttur, Bantwal, and Mangalore with live slot availability.',
    url: '/',
    siteName: 'Venuo',
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: '/assets/images/sullia_navoor_ansariya_auditorium.jpg',
        width: 1200,
        height: 630,
        alt: 'Venuo Community Halls & Marriage Auditoriums in Dakshina Kannada',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Venuo: Community Halls & Marriage Auditoriums in Dakshina Kannada',
    description:
      'Check live slot availability and book community halls in Sullia, Puttur, Bantwal, and Mangalore.',
    images: ['/assets/images/sullia_navoor_ansariya_auditorium.jpg'],
  },
};

const HOMEPAGE_FAQS = [
  {
    q: 'How do I book a community hall or marriage auditorium on Venuo?',
    a: 'Select a verified venue in Sullia, Puttur, Bantwal, or Mangalore, check real-time morning, evening, or full-day slot availability, and submit a booking request with zero upfront charge.',
  },
  {
    q: 'How does the 48-hour slot hold and advance payment work?',
    a: 'Once the hall administrator reviews and approves your request, your date and slot are locked for 48 hours while you complete the configured advance payment online via Razorpay.',
  },
  {
    q: 'Are double-bookings prevented on popular wedding dates?',
    a: 'Yes. Venuo enforces strict slot locks so once a slot is held or confirmed for an event date, no conflicting booking can reserve that same slot.',
  },
  {
    q: 'Can I cancel a booking or check my reservation status online?',
    a: 'Yes. Visit the Track Booking Status page with your booking reference and phone number to monitor approval status, pay your advance, or cancel under the venue refund policy.',
  },
];

export default async function HomePage() {
  const [venues, locations] = await Promise.all([
    dbService.getHalls(),
    dbService.getLocations(),
  ]);

  const heroVenue =
    venues.find((v) => v.imageUrl?.includes('shoolin')) ||
    venues.find((v) => v.imageUrl?.startsWith('/assets/')) ||
    venues[0];
  const heroPhoto = heroVenue?.imageUrl
    ? heroVenue.imageUrl.startsWith('http') || heroVenue.imageUrl.startsWith('/')
      ? heroVenue.imageUrl
      : `/${heroVenue.imageUrl}`
    : '/assets/images/mangalore_maravoor_shoolin_palace.jpg';

  const totalCapacity = venues.reduce((acc, v) => acc + v.capacity, 0);

  const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://venuo.in').replace(/\/$/, '');
  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Verified Community Venues & Auditoriums in Dakshina Kannada',
    description: 'Community halls, wedding mandapams, and auditoriums across Sullia, Puttur, Bantwal, and Mangalore.',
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
    <div className="bg-paper text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      {/* Editorial Stage Hero */}
      <section className="hero-stage border-b border-rule py-8 lg:py-10">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10 lg:gap-14 items-center">
            <div className="min-w-0">
              <h1 className="hero-headline font-bold text-ink">
                Community halls across Dakshina Kannada
              </h1>

              <p className="hero-lead mt-4">
                Compare live morning, evening, and full-day slots before requesting your date.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link href="/#venues-section" className="hero-btn-primary text-sm">
                  Browse {venues.length} venues
                </Link>
                <Link href="/availability" className="hero-btn-secondary text-sm">
                  <Calendar className="w-4 h-4 text-accent" aria-hidden="true" />
                  <span>Check availability</span>
                </Link>
              </div>

              <dl className="mt-8 pt-6 border-t border-rule grid grid-cols-3 gap-4">
                <div className="min-w-0">
                  <dt className="text-xs text-ink-2">Verified halls</dt>
                  <dd className="num text-xl sm:text-2xl font-bold text-ink mt-1">
                    {venues.length}
                  </dd>
                </div>
                <div className="min-w-0 pl-4 border-l border-rule">
                  <dt className="text-xs text-ink-2">Guest capacity</dt>
                  <dd className="num text-xl sm:text-2xl font-bold text-ink mt-1">
                    {totalCapacity.toLocaleString('en-IN')}
                  </dd>
                </div>
                <div className="min-w-0 pl-4 border-l border-rule">
                  <dt className="text-xs text-ink-2">Localities</dt>
                  <dd className="num text-xl sm:text-2xl font-bold text-ink mt-1">
                    {locations.length}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="min-w-0">
              <figure className="hero-frame m-0">
                <div
                  className="relative aspect-[16/10] sm:aspect-[16/11] lg:aspect-[5/4] lg:max-h-[540px] w-full"
                  data-slot="hero"
                  data-alt="Verified Dakshina Kannada community auditorium interior prepared for a celebration"
                >
                  <img
                    src={heroPhoto}
                    alt={
                      heroVenue
                        ? `${heroVenue.name} in ${heroVenue.location}`
                        : 'Verified Dakshina Kannada community auditorium'
                    }
                    width={1200}
                    height={960}
                    fetchPriority="high"
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="border-t border-rule bg-surface px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-ink truncate">
                      {heroVenue?.name || 'Dakshina Kannada Auditorium'}
                    </div>
                    <div className="text-xs text-ink-2 truncate">
                      {heroVenue?.location || 'Sullia, Puttur, Bantwal, and Mangalore'}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="num font-semibold text-ink">
                      Up to {(heroVenue?.capacity ?? 1000).toLocaleString('en-IN')} guests
                    </span>
                    {heroVenue && (
                      <Link
                        href={`/venues/${heroVenue.id}`}
                        className="font-semibold text-accent underline underline-offset-4 hover:text-accent-hover transition-colors whitespace-nowrap"
                      >
                        Inspect venue
                      </Link>
                    )}
                  </div>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* Main Browse & Explore Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
        <div>
          <div className="mb-8">
            <h2 className="text-2xl font-bold tracking-tight text-ink">
              Explore Community Venues in Dakshina Kannada
            </h2>
            <p className="text-xs sm:text-sm text-ink-2 mt-1">
              Filter by region (Sullia, Puttur, Bantwal, Mangalore), guest capacity, and date availability.
            </p>
          </div>

          <VenuesExplorer venues={venues} locations={locations} />
        </div>

        {/* Simple 4-Step Booking Guide */}
        <section className="space-y-6 pt-6 border-t border-rule">
          <div>
            <h3 className="text-2xl font-bold text-ink">
              How booking works
            </h3>
            <p className="text-xs sm:text-sm text-ink-2 mt-1">
              Straightforward online booking with clear slot tariffs and advance payment protection.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-2xl bg-surface border border-rule space-y-3 airbnb-card-hover">
              <div className="w-8 h-8 rounded-full bg-paper-2 text-ink font-bold text-xs flex items-center justify-center">
                1
              </div>
              <h4 className="font-semibold text-ink text-sm">Pick Venue &amp; Slot</h4>
              <p className="text-xs text-ink-2 leading-relaxed">
                Filter across Sullia, Puttur, Bantwal, and Mangalore, choose morning, evening, or full-day slots, and review transparent tariffs.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-surface border border-rule space-y-3 airbnb-card-hover">
              <div className="w-8 h-8 rounded-full bg-paper-2 text-ink font-bold text-xs flex items-center justify-center">
                2
              </div>
              <h4 className="font-semibold text-ink text-sm">Submit Online Request</h4>
              <p className="text-xs text-ink-2 leading-relaxed">
                Enter event details, expected guest count, and contact information with ₹0 upfront payment. Instant booking reference generated.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-surface border border-rule space-y-3 airbnb-card-hover">
              <div className="w-8 h-8 rounded-full bg-paper-2 text-ink font-bold text-xs flex items-center justify-center">
                3
              </div>
              <h4 className="font-semibold text-ink text-sm">Officer Review &amp; 48h Hold</h4>
              <p className="text-xs text-ink-2 leading-relaxed">
                The hall authority reviews event purpose and grants approval, locking the slot with an exclusive 48-hour advance payment hold window.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-surface border border-rule space-y-3 airbnb-card-hover">
              <div className="w-8 h-8 rounded-full bg-paper-2 text-ink font-bold text-xs flex items-center justify-center">
                4
              </div>
              <h4 className="font-semibold text-ink text-sm">Pay Advance &amp; Confirm</h4>
              <p className="text-xs text-ink-2 leading-relaxed">
                Complete the venue advance payment securely via Razorpay to receive an official booking confirmation and printable receipt.
              </p>
            </div>
          </div>
        </section>

        {/* Quick Tracking Strip */}
        <section className="bg-surface rounded-3xl p-8 border border-rule airbnb-card-shadow flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="space-y-1">
            <h3 className="text-xl font-bold text-ink">
              Track your reservation status &amp; pay advance
            </h3>
            <p className="text-xs text-ink-2">
              Enter your booking reference (e.g. DK-20261028-101) to check approval status and hold timers.
            </p>
          </div>

          <Link
            href="/status"
            className="shrink-0 px-6 py-3 rounded-full bg-ink hover:bg-charcoal text-paper text-xs font-semibold transition-colors flex items-center space-x-2"
          >
            <Search className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Track Booking Status</span>
          </Link>
        </section>

        {/* Frequently Asked Questions (SEO + User Clarity) */}
        <section className="space-y-6 pt-6 border-t border-rule">
          <div>
            <h3 className="text-xl font-bold text-ink">
              Frequently asked questions
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {HOMEPAGE_FAQS.map((item) => (
              <div key={item.q} className="p-5 rounded-2xl bg-paper-2/60 border border-rule space-y-1.5">
                <h4 className="font-semibold text-sm text-ink">{item.q}</h4>
                <p className="text-xs text-ink-2 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Regional Search Directory */}
        <section className="space-y-6 pt-6 border-t border-rule">
          <div>
            <h3 className="text-xl font-bold text-ink">
              Popular community venue hubs in Dakshina Kannada
            </h3>
            <p className="text-xs text-ink-2 mt-0.5">
              Verified samudaya bhavanas, kalyana mantapas, and auditoriums by locality.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 text-xs">
            <div className="space-y-0.5">
              <div className="font-semibold text-ink">Navoor &amp; Aletty, Sullia</div>
              <div className="text-ink-2 text-[11px]">Grand Wedding Auditoriums</div>
            </div>
            <div className="space-y-0.5">
              <div className="font-semibold text-ink">Tenkila &amp; Bannur, Puttur</div>
              <div className="text-ink-2 text-[11px]">Modern Samudaya Bhavanas</div>
            </div>
            <div className="space-y-0.5">
              <div className="font-semibold text-ink">Mani &amp; Neralkatte, Bantwal</div>
              <div className="text-ink-2 text-[11px]">Highway Garden &amp; Banquet Halls</div>
            </div>
            <div className="space-y-0.5">
              <div className="font-semibold text-ink">Panemangalore</div>
              <div className="text-ink-2 text-[11px]">Accessible Multi-Event Halls</div>
            </div>
            <div className="space-y-0.5">
              <div className="font-semibold text-ink">Adyar &amp; Sahyadri, Mangalore</div>
              <div className="text-ink-2 text-[11px]">Air-Conditioned Convention Halls</div>
            </div>
            <div className="space-y-0.5">
              <div className="font-semibold text-ink">Maravoor &amp; Bajpe, Mangalore</div>
              <div className="text-ink-2 text-[11px]">Airport Corridor Reception Venues</div>
            </div>
            <div className="space-y-0.5">
              <div className="font-semibold text-ink">Netlamudnur</div>
              <div className="text-ink-2 text-[11px]">Outdoor Lawns &amp; Mandapams</div>
            </div>
            <div className="space-y-0.5">
              <div className="font-semibold text-ink">Dakshina Kannada</div>
              <div className="text-ink-2 text-[11px]">Live Slot Calendar &amp; Online Holds</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
