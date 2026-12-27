import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { dbService } from '@/lib/db/store';
import { getVenueZone, formatImageUrl, formatShortLocality, isOptimizableImageUrl } from '@/lib/venue-utils';
import { calculateBookingBreakdown } from '@/lib/pricing';
import {
  MapPin,
  Clock,
  ArrowLeft,
  ShieldCheck,
  Check,
  Users,
  Calendar,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const venue = await dbService.getHall(id);

  if (!venue) {
    return {
      title: 'Venue Not Found | Venuo',
      description: 'The requested community venue could not be found.',
    };
  }

  const zone = getVenueZone(venue);
  const minPrice = venue.timeSlots.length
    ? Math.min(...venue.timeSlots.map((s) => s.basePricePaise))
    : 2500000;
  const pricing = calculateBookingBreakdown({
    basePricePaise: minPrice,
    advancePercentage: venue.advancePercentage,
    cleaningDepositPaise: venue.cleaningDepositPaise,
    commissionPercentage: venue.commissionPercentage,
  });
  const priceFormatted = (minPrice / 100).toLocaleString('en-IN');
  const heroImg = formatImageUrl(venue.imageUrl);

  const title = `${venue.name} in ${zone.title}`;
  const description = `Book ${venue.name} in ${venue.location} for up to ${venue.capacity} guests. Slot tariffs start at ₹${priceFormatted} with ${pricing.advancePercentage}% advance hold.`;

  return {
    title,
    description,
    alternates: { canonical: `/venues/${venue.id}` },
    openGraph: {
      title: `${venue.name} | Venuo`,
      description,
      url: `/venues/${venue.id}`,
      images: [{ url: heroImg, width: 1200, height: 630, alt: venue.name }],
    },
  };
}

export default async function VenueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const venue = await dbService.getHall(id);

  if (!venue) {
    notFound();
  }

  const zone = getVenueZone(venue);
  const minPrice = venue.timeSlots.length
    ? Math.min(...venue.timeSlots.map((s) => s.basePricePaise))
    : 0;
  const pricing = calculateBookingBreakdown({
    basePricePaise: minPrice,
    advancePercentage: venue.advancePercentage,
    cleaningDepositPaise: venue.cleaningDepositPaise,
    commissionPercentage: venue.commissionPercentage,
  });

  const heroImg = formatImageUrl(venue.imageUrl);
  const optimizeHeroImg = isOptimizableImageUrl(heroImg);

  const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://venuo.in').replace(/\/$/, '');
  const maxPrice = venue.timeSlots.length
    ? Math.max(...venue.timeSlots.map((s) => s.basePricePaise))
    : minPrice;
  const resolveAbsoluteImg = (img: string) =>
    img.startsWith('http') ? img : `${siteUrl}${img.startsWith('/') ? img : `/${img}`}`;

  const venueJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'EventVenue',
    '@id': `${siteUrl}/venues/${venue.id}#venue`,
    name: venue.name,
    description: venue.description,
    image: [resolveAbsoluteImg(heroImg)],
    address: {
      '@type': 'PostalAddress',
      streetAddress: venue.address,
      addressLocality: venue.location,
      addressRegion: 'Karnataka',
      addressCountry: 'IN',
    },
    maximumAttendeeCapacity: venue.capacity,
    telephone: venue.contactPhone,
    email: venue.contactEmail,
    url: `${siteUrl}/venues/${venue.id}`,
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'INR',
      lowPrice: (minPrice / 100).toFixed(2),
      highPrice: (maxPrice / 100).toFixed(2),
      offerCount: venue.timeSlots.length,
      url: `${siteUrl}/book?venueId=${venue.id}`,
    },
  };

  return (
    <div className="bg-white text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(venueJsonLd) }}
      />

      <div className="venuo-container py-8 md:py-12 space-y-10">
        {/* Back link */}
        <div>
          <Link
            href="/#venues-section"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-areca hover:underline underline-offset-4"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>All halls</span>
          </Link>
        </div>

        {/* Title Header */}
        <div className="space-y-2 max-w-3xl">
          <p className="text-[14px] font-medium text-grey flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-areca" aria-hidden="true" />
            <span>{zone.title} · {formatShortLocality(venue.location)}</span>
          </p>
          <h1 className="text-[clamp(2rem,4.5vw,3.5rem)] font-semibold tracking-[-0.02em] leading-[1.06] text-ink">
            {venue.name}
          </h1>
          <p className="text-[15px] text-grey num flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4" aria-hidden="true" />
              Up to {venue.capacity.toLocaleString('en-IN')} guests
            </span>
            <span aria-hidden="true">·</span>
            <span>{venue.timeSlots.length} daily slots</span>
            <span aria-hidden="true">·</span>
            <span>{pricing.advancePercentage}% advance hold</span>
          </p>
        </div>

        {/* Single large real photograph — rounded 20px, no fake stock gallery filler */}
        <div className="relative aspect-[16/9] max-h-[580px] w-full rounded-[20px] overflow-hidden bg-mist">
          <Image
            src={heroImg}
            alt={venue.name}
            fill
            preload
            unoptimized={!optimizeHeroImg}
            referrerPolicy={optimizeHeroImg ? undefined : 'no-referrer'}
            sizes="(max-width: 1200px) 100vw, 1200px"
            className="object-cover"
          />
        </div>

        {/* Two-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Details */}
          <div className="lg:col-span-7 space-y-12">
            <section className="space-y-3">
              <h2 className="text-[24px] font-semibold tracking-tight text-ink">
                About this hall
              </h2>
              <p className="text-[17px] text-grey leading-relaxed whitespace-pre-line">
                {venue.description}
              </p>
              <p className="text-[14px] text-ink pt-2">
                <span className="text-grey">Address: </span>
                {venue.address}
              </p>
              <p className="text-[14px] text-ink num">
                <span className="text-grey">Contact: </span>
                {venue.contactPhone} · {venue.contactEmail}
              </p>
            </section>

            {/* Amenities */}
            {venue.facilities.length > 0 && (
              <section className="space-y-4 pt-8 border-t border-rule">
                <h2 className="text-[24px] font-semibold tracking-tight text-ink">
                  Amenities
                </h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {venue.facilities.map((fac) => (
                    <li key={fac.id} className="flex items-start gap-3">
                      <Check
                        className="w-5 h-5 text-areca shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-[15px] font-medium text-ink">{fac.name}</p>
                        {fac.description && (
                          <p className="text-[13px] text-grey mt-0.5">{fac.description}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Slots & Tariffs */}
            <section className="space-y-4 pt-8 border-t border-rule">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2 className="text-[24px] font-semibold tracking-tight text-ink">
                  Time slots &amp; tariffs
                </h2>
                <Link
                  href={`/availability?venueId=${venue.id}`}
                  className="btn-secondary min-h-[36px] px-0 text-[14px]"
                >
                  <Calendar className="w-4 h-4" aria-hidden="true" />
                  <span>Open live calendar</span>
                </Link>
              </div>
              <div className="divide-y divide-rule border-t border-b border-rule">
                {venue.timeSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="py-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-[16px] font-medium text-ink">{slot.label}</p>
                      <p className="text-[14px] text-grey num flex items-center gap-1.5 mt-0.5">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {slot.startTime} – {slot.endTime}
                      </p>
                    </div>
                    <div className="text-right num shrink-0">
                      <p className="text-[18px] font-semibold text-ink">
                        ₹{(slot.basePricePaise / 100).toLocaleString('en-IN')}
                      </p>
                      <p className="text-[12px] text-grey">
                        {pricing.advancePercentage}% advance
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Rules */}
            <section className="space-y-3 pt-8 border-t border-rule">
              <h2 className="text-[24px] font-semibold tracking-tight text-ink">
                Hall rules
              </h2>
              <p className="text-[15px] text-grey leading-relaxed whitespace-pre-line bg-mist p-6 rounded-[20px]">
                {venue.rules}
              </p>
            </section>
          </div>

          {/* Sticky Booking Summary Panel */}
          <aside className="lg:col-span-5 lg:sticky lg:top-20">
            <div className="rounded-[24px] bg-mist p-6 md:p-8 space-y-6">
              <div className="flex items-baseline justify-between gap-2 pb-5 border-b border-rule-strong/60">
                <div className="num">
                  <span className="text-[32px] font-semibold text-ink tracking-tight">
                    ₹{(minPrice / 100).toLocaleString('en-IN')}
                  </span>
                  <span className="text-[14px] text-grey ml-1.5">starting slot</span>
                </div>
              </div>

              <div className="space-y-3 text-[15px]">
                <div className="flex justify-between gap-2">
                  <span className="text-grey">Base slot tariff</span>
                  <span className="num font-medium text-ink">
                    ₹{(pricing.baseTariffPaise / 100).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-grey">
                    Advance to hold ({pricing.advancePercentage}%)
                  </span>
                  <span className="num font-medium text-ink">
                    ₹{(pricing.advancePaise / 100).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-grey">Refundable cleaning deposit</span>
                  <span className="num font-medium text-ink">
                    ₹{(pricing.cleaningDepositPaise / 100).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="pt-3 border-t border-rule-strong/60 flex justify-between gap-2 font-semibold text-ink">
                  <span>Total reservation fee</span>
                  <span className="num">
                    ₹{(pricing.totalWithDepositPaise / 100).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <Link
                  href={`/book?venueId=${venue.id}`}
                  className="btn-primary w-full"
                >
                  Reserve this hall
                </Link>
                <Link
                  href={`/availability?venueId=${venue.id}`}
                  className="btn-secondary w-full"
                >
                  Check live availability calendar
                </Link>
              </div>

              <p className="text-[13px] text-grey flex items-start gap-2 pt-2">
                <ShieldCheck className="w-4 h-4 text-areca shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Exclusive 48-hour hold upon officer review. Database slot locks prevent double-bookings.
                </span>
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
