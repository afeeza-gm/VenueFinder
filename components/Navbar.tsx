'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Search, Menu, X } from 'lucide-react';
import { useSearchState } from './BookingSearchContext';
import NavLinkIndicator from './NavLinkIndicator';

const NAV_LINKS = [
  { href: '/#venues-section', match: '/', label: 'Explore Venues' },
  { href: '/availability', match: '/availability', label: 'Availability' },
  { href: '/book', match: '/book', label: 'Book a Hall' },
  { href: '/status', match: '/status', label: 'Check Status' },
];

const REGION_LABEL_MAP: Record<string, string> = {
  ALL: 'All Dakshina Kannada',
  ZONE_A: 'Sullia',
  ZONE_B: 'Puttur',
  ZONE_C: 'Bantwal',
  ZONE_D: 'Mangalore',
};

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    region,
    date,
    guests,
    isSearchDocked,
    scrollToExplore,
  } = useSearchState();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile menu on route change or Escape
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  if (pathname.startsWith('/admin')) {
    return null;
  }

  const isHome = pathname === '/';
  const showDockedSearch = !isHome || isSearchDocked;

  const handleDockedClick = () => {
    if (isHome) {
      scrollToExplore();
    } else {
      router.push('/#venues-section');
    }
  };

  const regionSummary = REGION_LABEL_MAP[region] || 'Dakshina Kannada';
  const dateSummary = date
    ? new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      })
    : 'Any date';
  const guestsSummary = guests > 0 ? `${guests.toLocaleString('en-IN')}+ guests` : 'Guests';

  return (
    <>
      <header className="sticky top-0 z-60 h-12 chrome-bar w-full overflow-x-clip">
        <div className="venuo-container h-full flex items-center justify-between gap-3">
          {/* Brand */}
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0 pressable rounded-full pr-1"
            aria-label="Venuo Home"
          >
            <img
              src="/logo.webp"
              alt="Venuo"
              width={24}
              height={24}
              className="w-6 h-6 rounded-md object-contain"
            />
            <span className="font-display text-[17px] font-bold tracking-[-0.03em] text-ink">
              venuo
            </span>
          </Link>

          {/* Center: Single search control docked into header on scroll (or non-home routes) */}
          <div
            className={`hidden md:flex items-center justify-center flex-1 max-w-md transition-opacity duration-200 ${
              showDockedSearch
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-0 pointer-events-none'
            }`}
            aria-hidden={!showDockedSearch}
          >
            <button
              type="button"
              onClick={handleDockedClick}
              tabIndex={showDockedSearch ? 0 : -1}
              className="h-8 w-full max-w-[360px] rounded-full bg-mist/90 hover:bg-paper-3 px-3.5 flex items-center justify-between gap-2 text-[12px] text-ink pressable transition-colors cursor-pointer"
              aria-label="Jump to venue search and filters"
            >
              <span className="flex items-center gap-2 min-w-0 truncate">
                <span className="font-medium truncate">{regionSummary}</span>
                <span className="text-rule-strong" aria-hidden="true">·</span>
                <span className="text-grey num truncate">{dateSummary}</span>
                <span className="text-rule-strong" aria-hidden="true">·</span>
                <span className="text-grey num truncate">{guestsSummary}</span>
              </span>
              <span className="w-5 h-5 rounded-full bg-areca text-white flex items-center justify-center shrink-0">
                <Search className="w-3 h-3" aria-hidden="true" />
              </span>
            </button>
          </div>

          {/* Right nav (desktop) */}
          <div className="flex items-center gap-1 shrink-0">
            <nav
              className="hidden lg:flex items-center gap-1"
              aria-label="Primary navigation"
            >
              {NAV_LINKS.map((link) => {
                const isActive =
                  link.match === '/'
                    ? pathname === '/'
                    : pathname.startsWith(link.match);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`px-3 h-8 inline-flex items-center rounded-full text-[13px] font-medium whitespace-nowrap pressable transition-colors ${
                      isActive
                        ? 'text-ink bg-mist'
                        : 'text-grey hover:text-ink'
                    }`}
                  >
                    {link.label}
                    <NavLinkIndicator />
                  </Link>
                );
              })}
            </nav>

            <Link
              href="/admin/login"
              className="hidden sm:inline-flex items-center h-8 px-3 rounded-full text-[13px] font-medium text-areca hover:bg-accent-soft whitespace-nowrap pressable transition-colors ml-1"
            >
              Admin Portal
              <NavLinkIndicator />
            </Link>

            {/* Mobile menu trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden w-11 h-11 -mr-2 inline-flex items-center justify-center rounded-full text-ink pressable"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile full-width translucent menu sheet */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="absolute inset-0 bg-ink/25"
            onClick={() => setMobileMenuOpen(false)}
          />
          <nav
            className="relative top-12 w-full floating-sheet border-b border-rule px-4 py-6 space-y-1"
            aria-label="Mobile navigation"
          >
            {NAV_LINKS.map((link) => {
              const isActive =
                link.match === '/'
                  ? pathname === '/'
                  : pathname.startsWith(link.match);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center min-h-[48px] px-4 rounded-xl text-[17px] font-medium transition-colors ${
                    isActive
                      ? 'bg-mist text-ink'
                      : 'text-ink hover:bg-mist/70'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <div className="pt-3 mt-3 border-t border-rule">
              <Link
                href="/admin/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center min-h-[48px] px-4 rounded-xl text-[15px] font-medium text-areca hover:bg-accent-soft transition-colors"
              >
                Admin Portal
              </Link>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
