'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnimatePresence, motion } from 'motion/react';
import SlotBar, { SlotBarState } from './SlotBar';

gsap.registerPlugin(ScrollTrigger);

interface StoryStep {
  number: string;
  title: string;
  copy: string;
  eyebrow: string;
  headline: string;
  headlineMono?: boolean;
  caption: string;
  slots: { morning: SlotBarState; evening: SlotBarState; fullDay: SlotBarState };
}

const STEPS: StoryStep[] = [
  {
    number: '01',
    title: 'Pick a slot',
    copy: 'Compare live morning, evening, and full-day availability before you fill out a form.',
    eyebrow: 'Available date',
    headline: 'Morning slot',
    caption: '7:30 AM – 1:30 PM · Free to request',
    slots: { morning: 'FREE', evening: 'FREE', fullDay: 'FREE' },
  },
  {
    number: '02',
    title: 'Send request',
    copy: 'Enter event details and guest count to receive your booking reference instantly.',
    eyebrow: 'Due today',
    headline: '₹0 upfront',
    caption: 'Reference issued · Awaiting officer review',
    slots: { morning: 'HELD', evening: 'FREE', fullDay: 'HELD' },
  },
  {
    number: '03',
    title: '48-hour exclusive hold',
    copy: 'Once approved, the slot locks exclusively for you while you complete the advance.',
    eyebrow: 'Hold window',
    headline: '47:59:12',
    headlineMono: true,
    caption: 'Locked exclusively · No conflicting bookings',
    slots: { morning: 'HELD', evening: 'FREE', fullDay: 'HELD' },
  },
  {
    number: '04',
    title: 'Pay advance & confirm',
    copy: 'Settle the advance via Razorpay to lock your date and download a receipt.',
    eyebrow: 'Reservation locked',
    headline: 'Confirmed',
    caption: 'Receipt issued · Double-booking prevented',
    slots: { morning: 'BOOKED', evening: 'FREE', fullDay: 'BOOKED' },
  },
];

export default function BookingStory() {
  const wrapperRef = useRef<HTMLElement>(null);
  const railFillRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<ScrollTrigger | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const el = wrapperRef.current;
      if (!el) return;

      const trigger = ScrollTrigger.create({
        trigger: el,
        start: 'top 48px',
        end: '+=1500',
        pin: true,
        scrub: 0.3,
        anticipatePin: 1,
        onUpdate: (self) => {
          const p = self.progress;
          if (railFillRef.current) {
            railFillRef.current.style.transform = `scaleY(${Math.max(0.08, p)})`;
          }
          const next = Math.min(3, Math.floor(p * 3.999));
          setActiveIndex((prev) => (prev === next ? prev : next));
        },
      });

      triggerRef.current = trigger;

      return () => {
        trigger.kill();
        triggerRef.current = null;
      };
    });

    return () => mm.revert();
  }, []);

  const handleStepClick = (idx: number) => {
    setActiveIndex(idx);
    const st = triggerRef.current;
    if (st) {
      const targetProgress = (idx + 0.2) / 4;
      const targetScroll = st.start + (st.end - st.start) * targetProgress;
      window.scrollTo({ top: targetScroll, behavior: 'smooth' });
    }
  };

  const current = STEPS[activeIndex];

  return (
    <section
      ref={wrapperRef}
      className="dark-section lg:h-[calc(100svh-48px)] lg:min-h-[520px] flex items-center py-20 lg:py-8"
      aria-labelledby="booking-story-heading"
    >
      <div className="venuo-container w-full">
        {/* Quiet, restrained header */}
        <div className="flex items-end justify-between gap-6 mb-10 lg:mb-12">
          <div>
            <h2 id="booking-story-heading" className="type-section text-[#F5F5F7]">
              How booking works
            </h2>
            <p className="mt-2 text-[16px] text-[#8E8E93]">
              Four simple steps from open date to confirmed hall.
            </p>
          </div>
          <p className="hidden lg:block num text-[13px] font-medium text-[#8E8E93] shrink-0">
            <span className="text-[#F5F5F7]">0{activeIndex + 1}</span> / 04
          </p>
        </div>

        {/* Desktop: airy editorial split — hairline step list left, single calm state slab right */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-12 xl:gap-20 items-center">
          {/* Left: 4 clean hairline rows + single thin scrubbed rule */}
          <div className="lg:col-span-6 relative pl-6">
            <div
              className="absolute left-0 top-2 bottom-2 w-px bg-white/10"
              aria-hidden="true"
            />
            <div
              ref={railFillRef}
              className="absolute left-0 top-2 bottom-2 w-[2px] -ml-[0.5px] bg-[#3FA58A] origin-top will-change-transform"
              style={{ transform: 'scaleY(0.25)' }}
              aria-hidden="true"
            />

            <div className="divide-y divide-white/10">
              {STEPS.map((step, i) => {
                const isActive = i === activeIndex;
                return (
                  <button
                    key={step.number}
                    type="button"
                    onClick={() => handleStepClick(i)}
                    className="w-full text-left py-4 xl:py-5 cursor-pointer group focus:outline-none focus-visible:ring-1 focus-visible:ring-[#3FA58A] rounded-sm"
                  >
                    <div className="flex items-baseline gap-4">
                      <span
                        className={`num text-[13px] font-medium transition-colors duration-300 ${
                          isActive
                            ? 'text-[#3FA58A]'
                            : 'text-white/30 group-hover:text-white/55'
                        }`}
                      >
                        {step.number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3
                          className={`font-display text-[22px] xl:text-[25px] font-semibold tracking-[-0.02em] leading-tight transition-colors duration-300 ${
                            isActive
                              ? 'text-[#F5F5F7]'
                              : 'text-white/35 group-hover:text-white/65'
                          }`}
                        >
                          {step.title}
                        </h3>
                        <AnimatePresence initial={false}>
                          {isActive && (
                            <motion.p
                              initial={{ opacity: 0, height: 0, marginTop: 0 }}
                              animate={{ opacity: 1, height: 'auto', marginTop: 8 }}
                              exit={{ opacity: 0, height: 0, marginTop: 0 }}
                              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                              className="text-[15px] text-[#A1A1A6] leading-relaxed max-w-[40ch] overflow-hidden"
                            >
                              {step.copy}
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: single quiet, spacious state card — one clear focal point */}
          <div className="lg:col-span-6">
            <div className="rounded-[24px] bg-[#242426] p-8 xl:p-11 flex flex-col justify-between min-h-[290px] xl:min-h-[330px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.number}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
                >
                  <p className="text-[13px] font-medium text-[#8E8E93]">
                    {current.eyebrow}
                  </p>
                  <p
                    className={`mt-2 text-[clamp(2.25rem,3.6vw,3.25rem)] font-semibold tracking-[-0.03em] leading-[1.05] text-[#F5F5F7] num ${
                      current.headlineMono ? 'font-mono text-[#F4A900]' : 'font-display'
                    }`}
                  >
                    {current.headline}
                  </p>
                </motion.div>
              </AnimatePresence>

              <div className="mt-10 space-y-4">
                <SlotBar explicit={current.slots} surface="dark" size="default" />
                <AnimatePresence mode="wait">
                  <motion.p
                    key={current.caption}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="text-[13px] text-[#8E8E93]"
                  >
                    {current.caption}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile stacked flow — clean, no pinning */}
        <div className="lg:hidden divide-y divide-white/10 border-t border-b border-white/10">
          {STEPS.map((step) => (
            <div key={step.number} className="py-6 space-y-4">
              <div className="flex items-baseline gap-3">
                <span className="num text-[12px] font-medium text-[#3FA58A]">
                  {step.number}
                </span>
                <div>
                  <h3 className="font-display text-[20px] font-semibold text-[#F5F5F7]">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-[14px] text-[#A1A1A6] leading-relaxed">
                    {step.copy}
                  </p>
                </div>
              </div>
              <SlotBar explicit={step.slots} surface="dark" size="compact" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
