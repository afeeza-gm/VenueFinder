'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Calendar, MapPin, Users, Search, ArrowRight, X } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnimatePresence, motion } from 'motion/react';
import { Hall, Facility, TimeSlot } from '@/types';
import { formatImageUrl, formatShortLocality, isOptimizableImageUrl } from '@/lib/venue-utils';
import SlotBar from './SlotBar';
import { useSearchState } from './BookingSearchContext';

gsap.registerPlugin(ScrollTrigger);

interface HeroSectionProps {
  heroVenue: (Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }) | null;
  venueCount: number;
  totalCapacity: number;
  localityCount: number;
  allVenueIds: string[];
  availableRegions: Array<{ id: string; name: string; count: number }>;
}

export default function HeroSection({
  heroVenue,
  venueCount,
  totalCapacity,
  localityCount,
  allVenueIds,
  availableRegions,
}: HeroSectionProps) {
  const {
    region,
    setRegion,
    date,
    setDate,
    guests,
    setGuests,
    availabilityByVenue,
    loadingAvailability,
    setIsSearchDocked,
    registerVenueIds,
    scrollToExplore,
  } = useSearchState();

  const sectionRef = useRef<HTMLElement>(null);
  const gridLayerRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const barSentinelRef = useRef<HTMLDivElement>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Register venue IDs so date changes fetch real /api/availability for every hall
  useEffect(() => {
    registerVenueIds(allVenueIds);
  }, [allVenueIds, registerVenueIds]);

  // Dock search into 48px header once hero booking bar scrolls out of view
  useEffect(() => {
    const sentinel = barSentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsSearchDocked(!entry.isIntersecting && entry.boundingClientRect.top < 48);
      },
      { rootMargin: '-48px 0px 0px 0px', threshold: 0 }
    );

    observer.observe(sentinel);
    return () => {
      observer.disconnect();
      setIsSearchDocked(false);
    };
  }, [setIsSearchDocked]);

  // Close mobile sheet on Escape
  useEffect(() => {
    if (!mobileSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileSheetOpen]);

  // Architectural grid cursor spotlight with gentle idle drift (zero React re-renders per frame)
  useEffect(() => {
    const layer = gridLayerRef.current;
    const section = sectionRef.current;
    if (!layer || !section) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      layer.style.setProperty('--hx', '50%');
      layer.style.setProperty('--hy', '42%');
      return;
    }

    let pointerActive = false;
    let currentX = 0;
    let currentY = 0;
    let targetX = 0;
    let targetY = 0;
    let rafId = 0;
    let startTime = performance.now();

    const rect = layer.getBoundingClientRect();
    currentX = targetX = rect.width * 0.5;
    currentY = targetY = rect.height * 0.42;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const bounds = layer.getBoundingClientRect();
      targetX = e.clientX - bounds.left;
      targetY = e.clientY - bounds.top;
      pointerActive = true;
    };

    const onPointerLeave = () => {
      pointerActive = false;
    };

    const tick = (now: number) => {
      if (!pointerActive) {
        const bounds = layer.getBoundingClientRect();
        const t = (now - startTime) * 0.00045;
        targetX = bounds.width * (0.5 + Math.sin(t) * 0.22);
        targetY = bounds.height * (0.42 + Math.cos(t * 0.78) * 0.16);
      }

      currentX += (targetX - currentX) * 0.12;
      currentY += (targetY - currentY) * 0.12;

      layer.style.setProperty('--hx', `${currentX.toFixed(1)}px`);
      layer.style.setProperty('--hy', `${currentY.toFixed(1)}px`);

      rafId = requestAnimationFrame(tick);
    };

    let isVisible = true;
    startTime = performance.now();
    section.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('pointerleave', onPointerLeave);

    const visibilityObserver = new IntersectionObserver(
      ([entry]) => {
        const nextVisible = entry.isIntersecting;
        if (nextVisible && !isVisible) {
          isVisible = true;
          rafId = requestAnimationFrame(tick);
        } else if (!nextVisible && isVisible) {
          isVisible = false;
          cancelAnimationFrame(rafId);
        }
      },
      { threshold: 0 }
    );
    visibilityObserver.observe(section);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      visibilityObserver.disconnect();
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  // GSAP ScrollTrigger: subtle inner photo depth on scroll while keeping frame aligned with navbar
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add(
      '(min-width: 768px) and (prefers-reduced-motion: no-preference)',
      () => {
        if (!photoRef.current || !sectionRef.current) return;
        gsap.fromTo(
          photoRef.current,
          { scale: 1.0, yPercent: 0 },
          {
            scale: 1.06,
            yPercent: 4,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top top',
              end: 'bottom 40%',
              scrub: 0.4,
            },
          }
        );
      }
    );
    return () => mm.revert();
  }, []);

  const heroPhoto = formatImageUrl(heroVenue?.imageUrl);
  const optimizeHeroPhoto = isOptimizableImageUrl(heroPhoto);
  const heroAvailability = heroVenue ? availabilityByVenue[heroVenue.id] : null;
  const todayStr = new Date().toISOString().split('T')[0];

  const handleCheckAvailability = (e: React.FormEvent) => {
    e.preventDefault();
    setMobileSheetOpen(false);
    scrollToExplore();
  };

  const selectedDateLabel = date
    ? new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      })
    : 'Pick date';

  return (
    <section ref={sectionRef} className="relative bg-white pt-4 md:pt-5 pb-8 md:pb-10 overflow-x-clip">
      {/* Subtle architectural grid + cursor-tracked Areca spotlight behind hero copy */}
      <div
        ref={gridLayerRef}
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] md:h-[420px] overflow-hidden z-0"
        style={{
          ['--hx' as string]: '50%',
          ['--hy' as string]: '42%',
        }}
        aria-hidden="true"
      >
        <div className="absolute inset-0 hero-grid-base" />
        <div className="absolute inset-0 hero-grid-glow" />
        <div className="absolute inset-0 hero-grid-spotlight" />
      </div>

      {/* Centered headline sized to keep the full hero + booking bar above the fold */}
      <div className="venuo-container relative z-10 text-center">
        <h1 className="type-hero max-w-[16ch] mx-auto">
          Your date, held.
        </h1>
        <p className="mt-2 md:mt-2.5 text-[15px] md:text-[16px] text-grey max-w-[44ch] md:max-w-none mx-auto leading-[1.45]">
          Check real morning, evening, and full-day availability for community halls across Dakshina Kannada.
        </p>
        <div className="mt-3.5 md:mt-4 flex flex-wrap items-center justify-center gap-3 md:gap-4">
          <button
            type="button"
            onClick={scrollToExplore}
            className="btn-primary"
          >
            Browse venues
          </button>
          <Link href="/availability" className="btn-secondary">
            Check availability
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Container-aligned hall photograph with floating booking bar anchored on its lower edge */}
      <div className="mt-5 md:mt-6 relative z-10 w-full">
        <div className="venuo-container">
          <div className="relative w-full overflow-hidden bg-mist rounded-[20px] aspect-[4/3] sm:aspect-[16/9] md:aspect-auto md:h-[clamp(236px,calc(100svh-340px),460px)]">
            <div ref={photoRef} className="absolute inset-0 will-change-transform">
              <Image
                src={heroPhoto}
                alt={
                  heroVenue
                    ? `${heroVenue.name} in ${formatShortLocality(heroVenue.location)}`
                    : 'Community auditorium in Dakshina Kannada'
                }
                fill
                preload
                unoptimized={!optimizeHeroPhoto}
                referrerPolicy={optimizeHeroPhoto ? undefined : 'no-referrer'}
                sizes="(max-width: 768px) 100vw, 1200px"
                className="object-cover object-[50%_40%]"
              />
            </div>

            {/* Subtle bottom readability scrim purely for featured hall caption */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
              style={{
                background:
                  'linear-gradient(to top, rgba(29,29,31,0.62) 0%, rgba(29,29,31,0) 100%)',
              }}
              aria-hidden="true"
            />

            {heroVenue && (
              <div className="hidden md:flex absolute bottom-12 inset-x-0 px-6 items-end justify-between text-white">
                <div>
                  <p className="text-[13px] font-medium text-white/85">
                    {formatShortLocality(heroVenue.location)}
                  </p>
                  <p className="font-display text-[20px] font-semibold tracking-tight leading-tight">
                    {heroVenue.name}
                  </p>
                </div>
                <Link
                  href={`/venues/${heroVenue.id}`}
                  className="inline-flex items-center gap-1.5 text-[14px] font-medium text-white underline underline-offset-4 hover:opacity-85 transition-opacity"
                >
                  Inspect venue
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            )}

            {/* Mobile featured venue link */}
            {heroVenue && (
              <div className="flex md:hidden absolute top-3 right-3">
                <Link
                  href={`/venues/${heroVenue.id}`}
                  className="min-h-[36px] px-3.5 rounded-full bg-white/90 text-ink text-[12px] font-medium inline-flex items-center gap-1"
                >
                  Inspect venue
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Floating booking bar anchored on the lower edge of the photo */}
        <div
          ref={barSentinelRef}
          className="venuo-container relative z-20 -mt-7 md:-mt-8"
        >
          {/* Desktop / Tablet floating pill bar */}
          <form
            onSubmit={handleCheckAvailability}
            className="hidden md:flex floating-bar p-2 pl-5 items-center gap-3 max-w-[1000px] mx-auto"
          >
            {/* Region */}
            <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer border-r border-rule pr-3">
              <MapPin className="w-4 h-4 text-areca shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-grey leading-tight">
                  Region
                </span>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  aria-label="Filter by region"
                  className="w-full bg-transparent text-[14px] font-medium text-ink focus:outline-none cursor-pointer truncate"
                >
                  <option value="ALL">All regions</option>
                  {availableRegions.map((r) => (
                    <option key={r.id} value={r.id} disabled={r.count === 0}>
                      {r.name} {r.count === 0 ? '(Coming soon)' : `(${r.count})`}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            {/* Date */}
            <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer border-r border-rule pr-3">
              <Calendar className="w-4 h-4 text-areca shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-grey leading-tight">
                  Event date
                </span>
                <input
                  type="date"
                  min={todayStr}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  aria-label="Pick event date"
                  className="w-full bg-transparent text-[14px] font-medium text-ink num focus:outline-none cursor-pointer"
                />
              </div>
            </label>

            {/* Guests */}
            <label className="flex items-center gap-2.5 w-[136px] shrink-0 cursor-pointer border-r border-rule pr-3">
              <Users className="w-4 h-4 text-areca shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-grey leading-tight">
                  Guests
                </span>
                <select
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  aria-label="Minimum guest capacity"
                  className="w-full bg-transparent text-[14px] font-medium text-ink num focus:outline-none cursor-pointer"
                >
                  <option value={0}>Any</option>
                  <option value={500}>500+</option>
                  <option value={1000}>1,000+</option>
                  <option value={1500}>1,500+</option>
                  <option value={2000}>2,000+</option>
                </select>
              </div>
            </label>

            {/* Live mini SlotBar for the featured hall */}
            <div className="hidden xl:block w-[224px] shrink-0 px-1">
              <SlotBar
                availability={heroAvailability}
                loading={Boolean(date) && loadingAvailability}
                size="compact"
                emptyLabel="Pick date"
              />
            </div>

            <button
              type="submit"
              className="btn-primary shrink-0 px-6"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>Check availability</span>
            </button>
          </form>

          {/* Mobile: single pill trigger opening a bottom sheet */}
          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="floating-bar w-full min-h-[56px] px-4 flex items-center justify-between gap-3 text-left pressable"
              aria-label="Open date and venue search"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-areca text-white flex items-center justify-center shrink-0">
                  <Search className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[14px] font-semibold text-ink truncate">
                    Check hall availability
                  </span>
                  <span className="block text-[12px] text-grey num truncate">
                    {region === 'ALL'
                      ? 'All regions'
                      : availableRegions.find((r) => r.id === region)?.name || 'Region'}{' '}
                    · {selectedDateLabel} · {guests > 0 ? `${guests}+` : 'Any guests'}
                  </span>
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-grey shrink-0" aria-hidden="true" />
            </button>

            {/* Mobile hero SlotBar */}
            <div className="mt-4 max-w-sm mx-auto">
              <SlotBar
                availability={heroAvailability}
                loading={Boolean(date) && loadingAvailability}
                size="compact"
                emptyLabel="Pick a date to see slots"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live stats — one quiet line */}
      <div className="venuo-container mt-4 md:mt-5 text-center">
        <p className="text-[14px] text-grey num">
          <span className="text-ink font-medium">{venueCount}</span> halls
          <span className="mx-2.5 text-rule-strong" aria-hidden="true">·</span>
          <span className="text-ink font-medium">{totalCapacity.toLocaleString('en-IN')}</span> guest capacity
          <span className="mx-2.5 text-rule-strong" aria-hidden="true">·</span>
          <span className="text-ink font-medium">{localityCount}</span> localities
        </p>
      </div>

      {/* Mobile bottom sheet for booking search */}
      <AnimatePresence>
        {mobileSheetOpen && (
          <div
            className="fixed inset-0 z-80 md:hidden flex items-end"
            role="dialog"
            aria-modal="true"
            aria-label="Search halls and check availability"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-ink/35"
              onClick={() => setMobileSheetOpen(false)}
            />
            <motion.form
              onSubmit={handleCheckAvailability}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.38 }}
              className="relative w-full floating-sheet rounded-t-[24px] p-5 safe-pb space-y-4 max-h-[88dvh] overflow-y-auto"
            >
              <div className="w-10 h-1 rounded-full bg-rule-strong mx-auto -mt-1 mb-2" aria-hidden="true" />
              <div className="flex items-center justify-between">
                <h2 className="text-[19px] font-semibold text-ink">Check availability</h2>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  className="w-11 h-11 -mr-2 rounded-full inline-flex items-center justify-center text-grey hover:text-ink pressable"
                  aria-label="Close search sheet"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-3">
                <label className="block">
                  <span className="block text-[13px] font-medium text-ink mb-1.5">Region</span>
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="venuo-input"
                  >
                    <option value="ALL">All regions</option>
                    {availableRegions.map((r) => (
                      <option key={r.id} value={r.id} disabled={r.count === 0}>
                        {r.name} {r.count === 0 ? '(Coming soon)' : `(${r.count})`}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="block text-[13px] font-medium text-ink mb-1.5">Event date</span>
                  <input
                    type="date"
                    min={todayStr}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="venuo-input num"
                  />
                </label>

                <label className="block">
                  <span className="block text-[13px] font-medium text-ink mb-1.5">Minimum guests</span>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="venuo-input num"
                  >
                    <option value={0}>Any capacity</option>
                    <option value={500}>500+ guests</option>
                    <option value={1000}>1,000+ guests</option>
                    <option value={1500}>1,500+ guests</option>
                    <option value={2000}>2,000+ guests</option>
                  </select>
                </label>
              </div>

              {heroVenue && (
                <div className="pt-2">
                  <p className="text-[12px] text-grey mb-2">
                    Live preview: {heroVenue.name}
                  </p>
                  <SlotBar
                    availability={heroAvailability}
                    loading={Boolean(date) && loadingAvailability}
                    size="default"
                    emptyLabel="Pick a date to see slots"
                  />
                </div>
              )}

              <button type="submit" className="btn-primary w-full mt-2">
                Show matching halls
              </button>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
