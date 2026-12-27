'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import { useSearchState } from './BookingSearchContext';
import { isOptimizableImageUrl } from '@/lib/venue-utils';

interface HubEntry {
  name: string;
  subtitle: string;
  filterLocality: string;
  filterRegion?: string;
  imageUrl?: string;
  venueName?: string;
  capacity?: number;
}

interface PopularHubsProps {
  hubs: HubEntry[];
}

export default function PopularHubs({ hubs }: PopularHubsProps) {
  const { setLocality, setRegion, scrollToExplore } = useSearchState();
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Smooth spring cursor tracking (zero React re-renders per mousemove)
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 260, damping: 28, mass: 0.45 });
  const y = useSpring(rawY, { stiffness: 260, damping: 28, mass: 0.45 });

  // Velocity-based subtle physical tilt as you sweep across hubs
  const velX = useVelocity(x);
  const smoothVelX = useSpring(velX, { stiffness: 200, damping: 26 });
  const rotate = useTransform(smoothVelX, [-900, 900], [-6, 6]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clampedX = Math.min(Math.max(0, e.clientX - rect.left), Math.max(0, rect.width - 336));
    rawX.set(clampedX);
    rawY.set(e.clientY - rect.top);
  };

  const handleMouseEnter = (idx: number, e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      // Snap on initial reveal so card doesn't fly across from (0, 0)
      if (hoveredIdx === null) {
        const clampedX = Math.min(Math.max(0, e.clientX - rect.left), Math.max(0, rect.width - 336));
        rawX.set(clampedX);
        rawY.set(e.clientY - rect.top);
        x.jump(clampedX);
        y.jump(e.clientY - rect.top);
      }
    }
    setHoveredIdx(idx);
  };

  const handleSelect = (hub: HubEntry) => {
    if (hub.filterRegion) {
      setRegion(hub.filterRegion);
    } else {
      setRegion('ALL');
    }
    setLocality(hub.filterLocality);
    scrollToExplore();
  };

  const activeHub = hoveredIdx !== null ? hubs[hoveredIdx] : null;

  return (
    <section className="bg-white venuo-section pt-10 md:pt-16">
      <div className="venuo-container">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="type-section text-ink">Popular hubs</h2>
            <p className="mt-2 text-[16px] text-grey">
              Hover a locality to preview its featured hall, or click to filter.
            </p>
          </div>
          <span className="hidden md:inline-block text-[13px] text-grey num">
            {hubs.length} localities
          </span>
        </div>

        <div
          ref={containerRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoveredIdx(null)}
          className="relative"
        >
          {/* Floating cursor-tracking preview image (desktop fine pointer only) */}
          <AnimatePresence>
            {activeHub?.imageUrl && (
              <motion.div
                key="hub-preview-card"
                initial={{ opacity: 0, scale: 0.84 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.86 }}
                transition={{ type: 'spring', stiffness: 340, damping: 30, mass: 0.5 }}
                style={{
                  x,
                  y,
                  rotate,
                  translateX: '24px',
                  translateY: '-52%',
                }}
                className="pointer-events-none hidden lg:block absolute top-0 left-0 z-30 w-[300px] h-[200px] rounded-[18px] overflow-hidden bg-ink shadow-[0_22px_50px_rgba(29,29,31,0.28)] ring-1 ring-black/10 will-change-transform"
                aria-hidden="true"
              >
                <div className="relative w-full h-full">
                  {hubs.map((hub, idx) => {
                    if (!hub.imageUrl) return null;
                    const isCurrent = idx === hoveredIdx;
                    const optimizeHubImg = isOptimizableImageUrl(hub.imageUrl);
                    return (
                      <motion.div
                        key={hub.name}
                        initial={false}
                        animate={{
                          opacity: isCurrent ? 1 : 0,
                          scale: isCurrent ? 1 : 1.06,
                        }}
                        transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                        className="absolute inset-0"
                        style={{ zIndex: isCurrent ? 2 : 1 }}
                      >
                        <Image
                          src={hub.imageUrl}
                          alt=""
                          fill
                          unoptimized={!optimizeHubImg}
                          referrerPolicy={optimizeHubImg ? undefined : 'no-referrer'}
                          sizes="300px"
                          priority={idx < 4}
                          className="object-cover"
                        />
                        <div
                          className="absolute inset-x-0 bottom-0 h-20"
                          style={{
                            background:
                              'linear-gradient(to top, rgba(29,29,31,0.78) 0%, rgba(29,29,31,0) 100%)',
                          }}
                        />
                        <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                          <p className="font-display text-[15px] font-semibold leading-tight truncate">
                            {hub.venueName || hub.name}
                          </p>
                          <p className="text-[12px] text-white/80 truncate mt-0.5">
                            {hub.subtitle}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <ul className="divide-y divide-rule border-t border-b border-rule">
            {hubs.map((hub, idx) => {
              const isAnyHovered = hoveredIdx !== null;
              const isHovered = hoveredIdx === idx;
              const optimizeHubImg = isOptimizableImageUrl(hub.imageUrl);
              return (
                <li key={hub.name}>
                  <button
                    type="button"
                    onMouseEnter={(e) => handleMouseEnter(idx, e)}
                    onFocus={() => setHoveredIdx(idx)}
                    onBlur={() => setHoveredIdx(null)}
                    onClick={() => handleSelect(hub)}
                    className="w-full py-5 md:py-7 flex items-center justify-between gap-4 md:gap-6 text-left cursor-pointer group pressable"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      {/* Inline thumbnail on mobile/tablet where cursor hover doesn't exist */}
                      {hub.imageUrl && (
                        <div className="relative lg:hidden w-14 h-14 rounded-xl overflow-hidden bg-mist shrink-0">
                          <Image
                            src={hub.imageUrl}
                            alt={hub.venueName || hub.name}
                            fill
                            unoptimized={!optimizeHubImg}
                            referrerPolicy={optimizeHubImg ? undefined : 'no-referrer'}
                            sizes="56px"
                            className="object-cover"
                          />
                        </div>
                      )}

                      <motion.div
                        animate={{
                          x: isHovered ? 10 : 0,
                          opacity: isAnyHovered ? (isHovered ? 1 : 0.32) : 1,
                        }}
                        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                        className="min-w-0"
                      >
                        <span className="block font-display text-[clamp(1.6rem,3.6vw,2.75rem)] font-semibold tracking-[-0.025em] leading-[1.08] text-ink truncate">
                          {hub.name}
                        </span>
                        <span className="block mt-1 text-[14px] text-grey truncate">
                          {hub.subtitle}
                        </span>
                      </motion.div>
                    </div>

                    <motion.span
                      animate={{
                        x: isHovered ? 4 : 0,
                        y: isHovered ? -4 : 0,
                        opacity: isAnyHovered ? (isHovered ? 1 : 0.25) : 0.55,
                      }}
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className={`w-11 h-11 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                        isHovered ? 'bg-areca text-white' : 'bg-mist text-ink'
                      }`}
                    >
                      <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
                    </motion.span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
