'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Search,
  SlidersHorizontal,
  Heart,
  X,
  ArrowRight,
  Users,
  Clock,
  Check,
  MapPin,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Hall, Facility, TimeSlot } from '@/types';
import { getVenueZone, formatImageUrl, formatShortLocality, extractLocalityChip, isOptimizableImageUrl } from '@/lib/venue-utils';
import SlotBar from './SlotBar';
import { useSearchState } from './BookingSearchContext';

gsap.registerPlugin(ScrollTrigger);

interface VenuesExplorerProps {
  venues: Array<Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }>;
  locations: string[];
}

const REGION_TABS = [
  { id: 'ALL', name: 'All' },
  { id: 'ZONE_A', name: 'Sullia' },
  { id: 'ZONE_B', name: 'Puttur' },
  { id: 'ZONE_C', name: 'Bantwal' },
  { id: 'ZONE_D', name: 'Mangalore' },
];

export default function VenuesExplorer({ venues }: VenuesExplorerProps) {
  const {
    region,
    setRegion,
    date,
    setDate,
    guests,
    setGuests,
    query,
    setQuery,
    locality,
    setLocality,
    sortBy,
    setSortBy,
    clearFilters,
    availabilityByVenue,
    loadingAvailability,
  } = useSearchState();

  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [modalVenue, setModalVenue] = useState<
    (Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }) | null
  >(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [localitiesOpen, setLocalitiesOpen] = useState(false);

  const gridRef = useRef<HTMLDivElement>(null);
  const modalCloseBtnRef = useRef<HTMLButtonElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  // Restore focus & handle Escape for Quick Details modal
  useEffect(() => {
    if (!modalVenue) return;
    modalCloseBtnRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalVenue(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      lastTriggerRef.current?.focus();
    };
  }, [modalVenue]);

  // Close mobile filter sheet on Escape
  useEffect(() => {
    if (!mobileFilterOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileFilterOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileFilterOpen]);

  // Gentle scroll parallax on venue photos (max 6% total delta)
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
      if (!gridRef.current) return;
      const imgs = gridRef.current.querySelectorAll<HTMLElement>('[data-parallax-img]');
      imgs.forEach((img) => {
        gsap.fromTo(
          img,
          { yPercent: -3 },
          {
            yPercent: 3,
            ease: 'none',
            scrollTrigger: {
              trigger: img.parentElement,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.4,
            },
          }
        );
      });
    });
    return () => mm.revert();
  }, [region, locality, guests, query, sortBy]);

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Distinct clean localities with counts
  const cleanLocalities = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of venues) {
      const chip = extractLocalityChip(v.location);
      if (!chip) continue;
      counts.set(chip, (counts.get(chip) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [venues]);

  const regionCounts = useMemo(() => {
    const map: Record<string, number> = { ALL: venues.length };
    for (const tab of REGION_TABS) {
      if (tab.id === 'ALL') continue;
      map[tab.id] = venues.filter((v) => getVenueZone(v).id === tab.id).length;
    }
    return map;
  }, [venues]);

  const filteredVenues = useMemo(() => {
    const q = query.toLowerCase().trim();
    return venues
      .filter((venue) => {
        const zoneInfo = getVenueZone(venue);
        const matchesZone = region === 'ALL' || zoneInfo.id === region;
        const matchesLoc =
          locality === 'ALL' ||
          venue.location.toLowerCase().includes(locality.toLowerCase()) ||
          venue.address.toLowerCase().includes(locality.toLowerCase());
        const matchesCap = guests === 0 || venue.capacity >= guests;
        const matchesSearch =
          !q ||
          venue.name.toLowerCase().includes(q) ||
          venue.location.toLowerCase().includes(q) ||
          venue.description.toLowerCase().includes(q) ||
          venue.address.toLowerCase().includes(q) ||
          zoneInfo.title.toLowerCase().includes(q);
        return matchesZone && matchesLoc && matchesCap && matchesSearch;
      })
      .sort((a, b) => {
        const minPriceA = a.timeSlots.length
          ? Math.min(...a.timeSlots.map((s) => s.basePricePaise))
          : 0;
        const minPriceB = b.timeSlots.length
          ? Math.min(...b.timeSlots.map((s) => s.basePricePaise))
          : 0;
        if (sortBy === 'price-asc') return minPriceA - minPriceB;
        if (sortBy === 'price-desc') return minPriceB - minPriceA;
        if (sortBy === 'capacity-desc') return b.capacity - a.capacity;
        return 0;
      });
  }, [venues, region, locality, guests, query, sortBy]);

  const appliedFilterCount =
    (region !== 'ALL' ? 1 : 0) +
    (locality !== 'ALL' ? 1 : 0) +
    (guests > 0 ? 1 : 0) +
    (query.trim() ? 1 : 0) +
    (date ? 1 : 0);

  const todayStr = new Date().toISOString().split('T')[0];
  const modalImgSrc = modalVenue ? formatImageUrl(modalVenue.imageUrl) : '';
  const optimizeModalImg = isOptimizableImageUrl(modalImgSrc);

  const openQuickDetails = (
    venue: Hall & { facilities: Facility[]; timeSlots: TimeSlot[] },
    trigger: HTMLElement | null
  ) => {
    lastTriggerRef.current = trigger;
    setModalVenue(venue);
  };

  return (
    <section id="venues-section" className="bg-white venuo-section scroll-mt-12">
      <div className="venuo-container">
        {/* Section Heading — left aligned to grid */}
        <div className="max-w-2xl mb-10">
          <h2 className="type-section text-ink">Explore halls</h2>
          <p className="mt-3 text-[17px] text-grey">
            Filter by region, capacity, or locality. Pick a date to light up real slot availability on every card.
          </p>
        </div>

        {/* Clean single-row filter bar — sits in normal flow so it never overlaps venue cards while scrolling */}
        <div className="mb-8 border-y border-rule py-3.5 bg-white">
          {/* Desktop Toolbar */}
          <div className="hidden md:flex flex-col">
            <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
              {/* Minimal segmented region tabs with animated active pill */}
              <div
                className="inline-flex items-center gap-0.5 p-1 rounded-full bg-mist shrink-0"
                role="tablist"
                aria-label="Filter venues by region"
              >
                {REGION_TABS.map((tab) => {
                  const count = regionCounts[tab.id] || 0;
                  const isDisabled = tab.id !== 'ALL' && count === 0;
                  const isSelected = region === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      disabled={isDisabled}
                      onClick={() => setRegion(tab.id)}
                      className={`relative h-8 px-3.5 rounded-full text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 pressable transition-colors ${
                        isSelected
                          ? 'text-white'
                          : isDisabled
                          ? 'text-muted cursor-not-allowed opacity-70'
                          : 'text-ink hover:text-areca cursor-pointer'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="region-active-pill"
                          transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                          className="absolute inset-0 rounded-full bg-ink"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{tab.name}</span>
                      {!isDisabled && (
                        <span
                          className={`relative z-10 num text-[11px] ${
                            isSelected ? 'text-white/75' : 'text-grey'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Compact Search, Capacity, Sort, and collapsible Locality toggle */}
              <div className="flex items-center gap-2 flex-1 justify-end min-w-0">
                <div className="relative w-full max-w-[200px]">
                  <Search
                    className="w-3.5 h-3.5 text-grey absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search halls…"
                    aria-label="Search halls by name or area"
                    className="w-full h-9 pl-8.5 pr-3 rounded-full bg-mist text-[13px] text-ink placeholder:text-grey focus:outline-none focus:bg-white focus:ring-1 focus:ring-areca transition-colors"
                  />
                </div>

                <select
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  aria-label="Minimum guest capacity"
                  className="h-9 leading-[36px] py-0 px-3.5 rounded-full bg-mist text-[13px] text-ink font-medium cursor-pointer focus:outline-none focus:ring-1 focus:ring-areca num shrink-0 align-middle"
                >
                  <option value={0}>Any capacity</option>
                  <option value={500}>500+</option>
                  <option value={1000}>1,000+</option>
                  <option value={1500}>1,500+</option>
                  <option value={2000}>2,000+</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort venues"
                  className="h-9 leading-[36px] py-0 px-3.5 rounded-full bg-mist text-[13px] text-ink font-medium cursor-pointer focus:outline-none focus:ring-1 focus:ring-areca shrink-0 align-middle"
                >
                  <option value="featured">Featured</option>
                  <option value="price-asc">Price: Low</option>
                  <option value="price-desc">Price: High</option>
                  <option value="capacity-desc">Largest</option>
                </select>

                <button
                  type="button"
                  onClick={() => setLocalitiesOpen((v) => !v)}
                  aria-expanded={localitiesOpen || locality !== 'ALL'}
                  className={`h-9 px-3.5 rounded-full text-[13px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap pressable transition-colors cursor-pointer shrink-0 ${
                    localitiesOpen || locality !== 'ALL'
                      ? 'bg-accent-soft text-areca'
                      : 'bg-mist text-ink hover:bg-paper-3'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {locality !== 'ALL' ? locality : 'Area'}
                  </span>
                </button>
              </div>
            </div>

            {/* Expandable locality strip — tucked away until requested or active */}
            <AnimatePresence initial={false}>
              {(localitiesOpen || locality !== 'ALL') && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                  className="overflow-hidden"
                >
                  <div className="pt-3 mt-3 border-t border-rule/70 flex items-center gap-2 overflow-x-auto scrollbar-none">
                    <button
                      type="button"
                      onClick={() => setLocality('ALL')}
                      className={`shrink-0 h-8 px-3 rounded-full text-[12px] font-medium pressable transition-colors cursor-pointer ${
                        locality === 'ALL'
                          ? 'bg-areca text-white'
                          : 'bg-mist text-ink hover:bg-paper-3'
                      }`}
                    >
                      All areas
                    </button>
                    {cleanLocalities.map((loc) => {
                      const isSelected = locality.toLowerCase() === loc.name.toLowerCase();
                      return (
                        <button
                          key={loc.name}
                          type="button"
                          onClick={() => setLocality(isSelected ? 'ALL' : loc.name)}
                          className={`shrink-0 h-8 px-3 rounded-full text-[12px] font-medium inline-flex items-center gap-1.5 pressable transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-areca text-white'
                              : 'bg-mist text-ink hover:bg-paper-3'
                          }`}
                        >
                          <span>{loc.name}</span>
                          <span
                            className={`num text-[11px] ${
                              isSelected ? 'text-white/80' : 'text-grey'
                            }`}
                          >
                            {loc.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Mobile Toolbar */}
          <div className="flex md:hidden items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-grey absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search halls or locality…"
                aria-label="Search halls"
                className="venuo-input pl-10 rounded-full text-[15px]"
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="btn-ghost min-h-[44px] px-4 shrink-0"
              aria-label={`Open filters${appliedFilterCount > 0 ? `, ${appliedFilterCount} applied` : ''}`}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              <span>Filters</span>
              {appliedFilterCount > 0 && (
                <span className="num w-5 h-5 rounded-full bg-areca text-white text-[11px] inline-flex items-center justify-center font-semibold">
                  {appliedFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Result count & clear bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-8 text-[14px]">
          <p className="text-grey num" aria-live="polite">
            <span className="text-ink font-medium">{filteredVenues.length}</span>{' '}
            {filteredVenues.length === 1 ? 'hall' : 'halls'}
            {date ? (
              <>
                {' '}
                · showing slots for{' '}
                <span className="text-ink font-medium">
                  {new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </>
            ) : null}
          </p>

          {appliedFilterCount > 0 && (
            <button
              type="button"
              onClick={() => {
                clearFilters();
                setDate('');
              }}
              className="btn-secondary min-h-[32px] text-[14px] px-0"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* Empty state */}
        {filteredVenues.length === 0 ? (
          <div className="py-20 text-center bg-mist rounded-[20px] px-6">
            <p className="text-[20px] font-semibold text-ink">No halls match.</p>
            <p className="mt-2 text-[15px] text-grey max-w-sm mx-auto">
              Try widening your region, locality, or minimum guest capacity.
            </p>
            <button
              type="button"
              onClick={() => {
                clearFilters();
                setDate('');
              }}
              className="btn-primary mt-6"
            >
              Clear filters
            </button>
          </div>
        ) : (
          /* First result is a wide feature; the rest are a 3-column grid (1-col mobile). No border or shadow. */
          <div
            ref={gridRef}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-12"
          >
            {filteredVenues.map((venue, index) => {
              const isFeatured = index === 0 && filteredVenues.length > 1;
              const zone = getVenueZone(venue);
              const imgSrc = formatImageUrl(venue.imageUrl);
              const optimizeImg = isOptimizableImageUrl(imgSrc);
              const isFav = !!favorites[venue.id];
              const minPrice = venue.timeSlots.length
                ? Math.min(...venue.timeSlots.map((s) => s.basePricePaise))
                : 0;
              const venueSlots = availabilityByVenue[venue.id] || null;
              const shortLocality = formatShortLocality(venue.location);

              return (
                <motion.article
                  layout="position"
                  transition={{ type: 'spring', bounce: 0, duration: 0.36 }}
                  key={venue.id}
                  className={`venue-card group flex flex-col ${
                    isFeatured
                      ? 'md:col-span-2 lg:col-span-3 lg:grid lg:grid-cols-12 lg:gap-8 lg:items-center'
                      : ''
                  }`}
                >
                  {/* 4:3 Photo container — no border, no shadow, rounded 20px */}
                  <div
                    className={`relative aspect-[4/3] w-full overflow-hidden rounded-[20px] bg-mist ${
                      isFeatured ? 'lg:col-span-7' : ''
                    }`}
                  >
                    <Link
                      href={`/venues/${venue.id}`}
                      className="block relative w-full h-full"
                      aria-label={`View ${venue.name}`}
                    >
                      <Image
                        data-parallax-img
                        src={imgSrc}
                        alt={venue.name}
                        fill
                        unoptimized={!optimizeImg}
                        referrerPolicy={optimizeImg ? undefined : 'no-referrer'}
                        sizes={
                          isFeatured
                            ? '(max-width: 1024px) 100vw, 700px'
                            : '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 400px'
                        }
                        className="object-cover scale-[1.07]"
                      />
                    </Link>

                    {/* Top-left region pill */}
                    <span className="pointer-events-none absolute top-3 left-3 px-3 py-1 rounded-full bg-white/92 text-ink text-[12px] font-medium">
                      {zone.shortLabel}
                    </span>

                    {/* Top-right 44px favorite button */}
                    <button
                      type="button"
                      onClick={(e) => toggleFavorite(venue.id, e)}
                      aria-label={isFav ? `Remove ${venue.name} from saved` : `Save ${venue.name}`}
                      aria-pressed={isFav}
                      className="absolute top-2 right-2 w-11 h-11 rounded-full bg-white/92 hover:bg-white inline-flex items-center justify-center pressable cursor-pointer"
                    >
                      <Heart
                        className={`w-[18px] h-[18px] transition-colors ${
                          isFav ? 'fill-[#C4153B] text-[#C4153B]' : 'text-ink'
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {/* Desktop hover/focus slot times & prices preview */}
                    <div className="card-slot-reveal hidden md:block absolute inset-x-3 bottom-3 rounded-[14px] bg-white/95 p-3">
                      <div className="space-y-1.5">
                        {venue.timeSlots.slice(0, 3).map((slot) => (
                          <div
                            key={slot.id}
                            className="flex items-center justify-between gap-2 text-[12px]"
                          >
                            <span className="text-grey truncate">
                              {slot.startTime}–{slot.endTime} · {slot.label.split('(')[0].trim()}
                            </span>
                            <span className="num font-semibold text-ink shrink-0">
                              ₹{(slot.basePricePaise / 100).toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div
                    className={`flex flex-col flex-1 pt-4 ${
                      isFeatured ? 'lg:col-span-5 lg:pt-0 lg:py-4' : ''
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2 text-[13px] text-grey">
                      <span className="truncate">{shortLocality}</span>
                      <span className="num shrink-0">
                        Up to {venue.capacity.toLocaleString('en-IN')} guests
                      </span>
                    </div>

                    <Link
                      href={`/venues/${venue.id}`}
                      className="mt-1.5 block hover:text-areca transition-colors"
                    >
                      <h3
                        className={`font-semibold text-ink tracking-tight leading-[1.2] ${
                          isFeatured ? 'text-[28px] lg:text-[34px]' : 'text-[20px]'
                        }`}
                      >
                        {venue.name}
                      </h3>
                    </Link>

                    <p className="mt-2 text-[15px] text-grey line-clamp-2 leading-[1.47]">
                      {venue.description}
                    </p>

                    <div className="mt-3 flex items-center gap-3 text-[13px] text-grey num">
                      <span>{venue.timeSlots.length} slots/day</span>
                      <span aria-hidden="true">·</span>
                      <span>{venue.advancePercentage ?? 25}% advance hold</span>
                    </div>

                    {/* Signature SlotBar */}
                    <div className="mt-4">
                      <SlotBar
                        availability={venueSlots}
                        loading={Boolean(date) && loadingAvailability}
                        size="compact"
                        emptyLabel="Pick a date to see slots"
                      />
                    </div>

                    {/* Price & actions */}
                    <div className="mt-5 pt-3 border-t border-rule flex items-center justify-between gap-3">
                      <div className="num">
                        <span className="text-[18px] font-semibold text-ink">
                          ₹{(minPrice / 100).toLocaleString('en-IN')}
                        </span>
                        <span className="text-[13px] text-grey ml-1">starts</span>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={(e) => openQuickDetails(venue, e.currentTarget)}
                          className="btn-secondary min-h-[40px] px-0 text-[14px]"
                        >
                          Quick view
                        </button>
                        <Link
                          href={
                            date
                              ? `/book?venueId=${venue.id}&date=${date}`
                              : `/book?venueId=${venue.id}`
                          }
                          className="inline-flex items-center gap-1 min-h-[40px] px-4 rounded-full bg-areca hover:bg-areca-hover text-white text-[14px] font-medium pressable transition-colors"
                        >
                          Reserve
                        </Link>
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>

      {/* Mobile Filter Sheet */}
      <AnimatePresence>
        {mobileFilterOpen && (
          <div
            className="fixed inset-0 z-80 md:hidden flex items-end"
            role="dialog"
            aria-modal="true"
            aria-label="Filter venues"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-ink/35"
              onClick={() => setMobileFilterOpen(false)}
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.38 }}
              className="relative w-full floating-sheet rounded-t-[24px] p-5 safe-pb space-y-5 max-h-[88dvh] overflow-y-auto"
            >
              <div className="w-10 h-1 rounded-full bg-rule-strong mx-auto -mt-1" aria-hidden="true" />
              <div className="flex items-center justify-between">
                <h2 className="text-[19px] font-semibold text-ink">Filters</h2>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  className="w-11 h-11 -mr-2 rounded-full inline-flex items-center justify-center text-grey hover:text-ink pressable"
                  aria-label="Close filters"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {/* Region */}
              <div>
                <p className="text-[13px] font-medium text-ink mb-2">Region</p>
                <div className="flex flex-wrap gap-2">
                  {REGION_TABS.map((tab) => {
                    const count = regionCounts[tab.id] || 0;
                    const isDisabled = tab.id !== 'ALL' && count === 0;
                    const isSelected = region === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => setRegion(tab.id)}
                        className={`min-h-[40px] px-4 rounded-full text-[14px] font-medium pressable transition-colors ${
                          isSelected
                            ? 'bg-ink text-white'
                            : isDisabled
                            ? 'bg-mist text-muted opacity-70'
                            : 'bg-mist text-ink'
                        }`}
                      >
                        {tab.name}{' '}
                        {isDisabled ? '· Soon' : `(${count})`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Date */}
              <label className="block">
                <span className="block text-[13px] font-medium text-ink mb-1.5">
                  Event date (for live slots)
                </span>
                <input
                  type="date"
                  min={todayStr}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="venuo-input num"
                />
              </label>

              {/* Capacity & Sort */}
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-[13px] font-medium text-ink mb-1.5">Capacity</span>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(Number(e.target.value))}
                    className="venuo-input num"
                  >
                    <option value={0}>Any</option>
                    <option value={500}>500+</option>
                    <option value={1000}>1,000+</option>
                    <option value={1500}>1,500+</option>
                    <option value={2000}>2,000+</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-[13px] font-medium text-ink mb-1.5">Sort by</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="venuo-input"
                  >
                    <option value="featured">Featured</option>
                    <option value="price-asc">Price: Low</option>
                    <option value="price-desc">Price: High</option>
                    <option value="capacity-desc">Largest</option>
                  </select>
                </label>
              </div>

              {/* Localities */}
              <div>
                <p className="text-[13px] font-medium text-ink mb-2">Locality</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setLocality('ALL')}
                    className={`min-h-[38px] px-3.5 rounded-full text-[13px] font-medium ${
                      locality === 'ALL' ? 'bg-areca text-white' : 'bg-mist text-ink'
                    }`}
                  >
                    All
                  </button>
                  {cleanLocalities.map((loc) => {
                    const isSelected = locality.toLowerCase() === loc.name.toLowerCase();
                    return (
                      <button
                        key={loc.name}
                        type="button"
                        onClick={() => setLocality(isSelected ? 'ALL' : loc.name)}
                        className={`min-h-[38px] px-3.5 rounded-full text-[13px] font-medium ${
                          isSelected ? 'bg-areca text-white' : 'bg-mist text-ink'
                        }`}
                      >
                        {loc.name} ({loc.count})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    clearFilters();
                    setDate('');
                  }}
                  className="btn-ghost flex-1"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  className="btn-primary flex-1"
                >
                  Show {filteredVenues.length}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Accessible Quick Details Modal */}
      <AnimatePresence>
        {modalVenue && (
          <div
            className="fixed inset-0 z-100 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-view-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 bg-ink/40"
              onClick={() => setModalVenue(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
              className="relative bg-white rounded-[24px] max-w-2xl w-full max-h-[88dvh] overflow-y-auto p-6 md:p-8 space-y-6"
            >
              <button
                ref={modalCloseBtnRef}
                type="button"
                onClick={() => setModalVenue(null)}
                aria-label="Close quick details"
                className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-mist hover:bg-paper-3 inline-flex items-center justify-center text-ink pressable cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="relative aspect-[16/9] w-full rounded-[20px] overflow-hidden bg-mist">
                <Image
                  src={modalImgSrc}
                  alt={modalVenue.name}
                  fill
                  unoptimized={!optimizeModalImg}
                  referrerPolicy={optimizeModalImg ? undefined : 'no-referrer'}
                  sizes="(max-width: 768px) 100vw, 640px"
                  className="object-cover"
                />
              </div>

              <div>
                <p className="text-[13px] font-medium text-grey flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-areca" aria-hidden="true" />
                  <span>{modalVenue.location}</span>
                </p>
                <h3
                  id="quick-view-title"
                  className="text-[26px] font-semibold tracking-tight text-ink mt-1"
                >
                  {modalVenue.name}
                </h3>
                <p className="text-[15px] text-grey mt-2 leading-relaxed">
                  {modalVenue.description}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 rounded-[16px] bg-mist text-[13px]">
                <div>
                  <span className="text-grey block">Capacity</span>
                  <span className="font-semibold text-ink num flex items-center gap-1 mt-0.5">
                    <Users className="w-3.5 h-3.5 text-grey" aria-hidden="true" />
                    {modalVenue.capacity.toLocaleString('en-IN')} guests
                  </span>
                </div>
                <div>
                  <span className="text-grey block">Helpline</span>
                  <span className="font-semibold text-ink num block mt-0.5">
                    {modalVenue.contactPhone}
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-grey block">Advance hold</span>
                  <span className="font-semibold text-ink num block mt-0.5">
                    {modalVenue.advancePercentage ?? 25}%
                  </span>
                </div>
              </div>

              {/* Slots & Tariffs */}
              <div className="space-y-2.5">
                <h4 className="text-[15px] font-semibold text-ink">Slots &amp; tariffs</h4>
                <div className="divide-y divide-rule">
                  {modalVenue.timeSlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="py-3 flex items-center justify-between gap-4 text-[14px]"
                    >
                      <div>
                        <p className="font-medium text-ink">{slot.label}</p>
                        <p className="text-[13px] text-grey num flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          {slot.startTime} – {slot.endTime}
                        </p>
                      </div>
                      <span className="num font-semibold text-ink shrink-0">
                        ₹{(slot.basePricePaise / 100).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Amenities */}
              {modalVenue.facilities.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-[15px] font-semibold text-ink">Amenities</h4>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[14px]">
                    {modalVenue.facilities.map((fac) => (
                      <li key={fac.id} className="flex items-start gap-2 text-ink">
                        <Check
                          className="w-4 h-4 text-areca shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{fac.name}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-4 border-t border-rule flex flex-wrap items-center justify-between gap-3">
                <Link
                  href={`/venues/${modalVenue.id}`}
                  className="btn-secondary px-0"
                >
                  Full venue page
                </Link>
                <Link
                  href={
                    date
                      ? `/book?venueId=${modalVenue.id}&date=${date}`
                      : `/book?venueId=${modalVenue.id}`
                  }
                  className="btn-primary"
                >
                  Reserve slot
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
