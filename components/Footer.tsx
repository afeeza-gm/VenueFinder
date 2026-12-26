'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, Globe } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useSearchState } from './BookingSearchContext';

gsap.registerPlugin(ScrollTrigger);

const WORDMARK_LETTERS = ['v', 'e', 'n', 'u', 'o'];

export default function Footer() {
  const { language, setLanguage, setRegion, scrollToExplore } = useSearchState();
  const footerRef = useRef<HTMLElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const letterRefs = useRef<Array<HTMLSpanElement | null>>([]);

  // Use GSAP ScrollTrigger so the footer always stays synchronized with BookingStory's pin-spacer.
  // The letters rise smoothly in a wave as the footer approaches view and settle before the very bottom;
  // scrolling back up cascades them smoothly downward instead of dropping all at once.
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const wordmark = wordmarkRef.current;
      const letters = letterRefs.current.filter(Boolean) as HTMLSpanElement[];
      if (!wordmark || letters.length === 0) return;

      const tween = gsap.fromTo(
        letters,
        {
          y: 72,
          opacity: 0.12,
        },
        {
          y: 0,
          opacity: 1,
          ease: 'power2.out',
          stagger: { each: 0.12, from: 'start' },
          scrollTrigger: {
            trigger: wordmark,
            start: 'top 98%',
            end: 'top 74%',
            scrub: 0.5,
            invalidateOnRefresh: true,
          },
        }
      );

      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    });

    return () => mm.revert();
  }, []);

  const jumpToRegion = (regionId: string) => {
    setRegion(regionId);
    if (window.location.pathname === '/') {
      scrollToExplore();
    }
  };

  // Subtle cursor-reactive Areca light bloom behind the backdrop wordmark (fine pointer only)
  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || !wordmarkRef.current) return;
    const rect = wordmarkRef.current.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    wordmarkRef.current.style.setProperty('--mx', `${xPct}%`);
    wordmarkRef.current.style.setProperty('--my', `${yPct}%`);
  };

  return (
    <footer
      ref={footerRef}
      onPointerMove={handlePointerMove}
      className="relative bg-[#141416] text-[#F5F5F7] mt-16 overflow-hidden"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#3FA58A]/45 to-transparent"
        aria-hidden="true"
      />

      <div className="venuo-container relative z-10 pt-11 md:pt-12 pb-5">
        {/* Top CTA strip */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-8 border-b border-white/10">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-display text-[clamp(1.85rem,3.4vw,2.75rem)] font-semibold tracking-[-0.03em] leading-[1.06] text-white">
              Your date, held.
            </h2>
            <p className="text-[14px] md:text-[15px] text-white/60">
              Verified community halls, real slot availability, and 48-hour exclusive holds across Dakshina Kannada.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/#venues-section"
              onClick={() => {
                if (typeof window !== 'undefined' && window.location.pathname === '/') {
                  scrollToExplore();
                }
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-full bg-[#3FA58A] hover:bg-[#4cb599] text-[#141416] text-[14px] font-semibold transition-colors pressable"
            >
              Browse venues
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/availability"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-white text-[14px] font-medium transition-colors pressable"
            >
              Check calendar
            </Link>
          </div>
        </div>

        {/* Link Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-8 py-8 border-b border-white/10 text-[13px]">
          <div className="space-y-3">
            <h4 className="font-display font-semibold text-white text-[13px]">Explore Regions</h4>
            <ul className="space-y-2.5 text-white/55">
              <li>
                <Link
                  href="/#venues-section"
                  onClick={() => jumpToRegion('ZONE_A')}
                  className="hover:text-white transition-colors"
                >
                  Sullia Community Auditoriums
                </Link>
              </li>
              <li>
                <Link
                  href="/#venues-section"
                  onClick={() => jumpToRegion('ZONE_B')}
                  className="hover:text-white transition-colors"
                >
                  Puttur Samudaya Bhavanas
                </Link>
              </li>
              <li>
                <Link
                  href="/#venues-section"
                  onClick={() => jumpToRegion('ZONE_C')}
                  className="hover:text-white transition-colors"
                >
                  Bantwal &amp; Mani Highway Halls
                </Link>
              </li>
              <li>
                <Link
                  href="/#venues-section"
                  onClick={() => jumpToRegion('ZONE_D')}
                  className="hover:text-white transition-colors"
                >
                  Mangalore Wedding Mandapams
                </Link>
              </li>
              <li>
                <Link href="/availability" className="hover:text-white transition-colors">
                  Dakshina Kannada Calendar
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-display font-semibold text-white text-[13px]">Booking Assistance</h4>
            <ul className="space-y-2.5 text-white/55">
              <li>
                <Link href="/availability" className="hover:text-white transition-colors">
                  Slot Availability Calendar
                </Link>
              </li>
              <li>
                <Link href="/book" className="hover:text-white transition-colors">
                  Submit Online Reservation
                </Link>
              </li>
              <li>
                <Link href="/status" className="hover:text-white transition-colors">
                  Track Booking Application
                </Link>
              </li>
              <li>
                <Link href="/#faq-section" className="hover:text-white transition-colors">
                  Help Centre &amp; FAQs
                </Link>
              </li>
              <li>
                <Link href="/#faq-section" className="hover:text-white transition-colors">
                  Cancellation &amp; Refund Rules
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-display font-semibold text-white text-[13px]">Civic Governance</h4>
            <ul className="space-y-2.5 text-white/55">
              <li>
                <Link href="/#faq-section" className="hover:text-white transition-colors">
                  Local Civic Guidelines
                </Link>
              </li>
              <li>
                <Link href="/#venues-section" className="hover:text-white transition-colors">
                  Sound &amp; Decibel Limits
                </Link>
              </li>
              <li>
                <Link href="/#venues-section" className="hover:text-white transition-colors">
                  Fire Safety &amp; Green Protocol
                </Link>
              </li>
              <li>
                <Link href="/#venues-section" className="hover:text-white transition-colors">
                  Waste Segregation Rules
                </Link>
              </li>
              <li>
                <Link href="/#venues-section" className="hover:text-white transition-colors">
                  Catering &amp; Kitchen Norms
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <img
                src="/logo.webp"
                alt="Venuo logo"
                width={20}
                height={20}
                className="w-5 h-5 rounded-md object-contain bg-white/95 p-0.5"
              />
              <h4 className="font-display font-semibold text-white text-[13px]">Venuo Network</h4>
            </div>
            <p className="text-white/55 leading-relaxed text-[13px]">
              Community hall reservations across Dakshina Kannada. Real slot availability, 48-hour payment holds, and Razorpay advance verification.
            </p>
            <div className="pt-1">
              <Link
                href="/admin/login"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[#3FA58A] hover:text-[#6fd1b6] hover:underline underline-offset-4 transition-colors"
              >
                Officer &amp; Admin Login
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Legal, Language & Currency bar */}
        <div className="pt-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-[12px] text-white/50">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span>&copy; {new Date().getFullYear()} Venuo</span>
            <Link href="/sitemap.xml" className="hover:text-white transition-colors">
              Sitemap
            </Link>
            <Link href="/#faq-section" className="hover:text-white transition-colors">
              Terms
            </Link>
            <Link href="/#faq-section" className="hover:text-white transition-colors">
              Privacy
            </Link>
            <Link href="/availability" className="hover:text-white transition-colors">
              Availability Rules
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-white/80 font-medium cursor-pointer">
              <Globe className="w-3.5 h-3.5 text-white/50" aria-hidden="true" />
              <span className="sr-only">Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'en' | 'kn')}
                aria-label="Select display language"
                className="bg-transparent text-white/85 text-[12px] font-medium focus:outline-none cursor-pointer pr-1 [&>option]:text-ink"
              >
                <option value="en">English (IN)</option>
                <option value="kn">ಕನ್ನಡ (beta)</option>
              </select>
            </label>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span
              className="text-white/80 font-medium num"
              title="All tariffs are settled in Indian Rupees (INR)"
            >
              ₹ INR
            </span>
          </div>
        </div>
      </div>

      {/* Giant staggered scroll-revealed "venuo" backdrop wordmark */}
      <div
        ref={wordmarkRef}
        style={{
          ['--mx' as string]: '50%',
          ['--my' as string]: '55%',
        }}
        className="relative w-full select-none pointer-events-none flex justify-center items-end overflow-hidden pt-2 -mb-[0.12em]"
        aria-hidden="true"
      >
        {/* Subtle cursor-reactive Areca light bloom behind the wordmark */}
        <div
          className="absolute inset-0 opacity-55 transition-opacity duration-500"
          style={{
            background:
              'radial-gradient(28% 85% at var(--mx) var(--my), rgba(63,165,138,0.26) 0%, rgba(14,83,65,0) 72%)',
          }}
        />

        <div className="relative z-10 font-display font-bold lowercase leading-[0.82] tracking-[-0.05em] text-[clamp(4.5rem,20vw,18rem)] whitespace-nowrap">
          {WORDMARK_LETTERS.map((char, idx) => (
            <span
              key={char}
              ref={(el) => {
                letterRefs.current[idx] = el;
              }}
              className="inline-block will-change-transform text-transparent bg-clip-text bg-gradient-to-b from-white/24 via-white/12 to-white/[0.04]"
            >
              {char}
            </span>
          ))}
        </div>
      </div>
    </footer>
  );
}
