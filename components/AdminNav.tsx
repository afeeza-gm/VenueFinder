'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logoutAdminAction } from '@/app/actions/admin';
import NavLinkIndicator from './NavLinkIndicator';
import {
  CalendarDays,
  CreditCard,
  FilePlus2,
  FolderKanban,
  LogOut,
  Settings,
  Building,
} from 'lucide-react';

export default function AdminNav() {
  const pathname = usePathname();

  const links = [
    { href: '/admin/venues', label: 'Venues', icon: Building },
    { href: '/admin/bookings', label: 'Bookings', icon: FolderKanban },
    { href: '/admin/bookings/new', label: 'Offline Booking', icon: FilePlus2 },
    { href: '/admin/maintenance', label: 'Maintenance', icon: CalendarDays },
    { href: '/admin/payments', label: 'Payments', icon: CreditCard },
    { href: '/admin/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <header className="bg-ink text-[#F5F5F7] sticky top-0 z-60 h-14">
      <div className="venuo-container h-full flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/logo.webp"
            alt="Venuo logo"
            width={26}
            height={26}
            className="w-6 h-6 rounded-md object-contain bg-white"
          />
          <span className="font-semibold text-[14px] tracking-tight text-[#F5F5F7]">
            Venuo Admin
          </span>
        </div>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Admin navigation">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-1.5 px-3 h-8 rounded-full text-[12px] font-medium pressable transition-colors ${
                  isActive
                    ? 'bg-[#3FA58A] text-[#1D1D1F] font-semibold'
                    : 'text-[#C7C7CC] hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{link.label}</span>
                <NavLinkIndicator variant={isActive ? 'dark' : 'light'} />
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/"
            target="_blank"
            className="text-[12px] text-[#C7C7CC] hover:text-white transition-colors"
          >
            Public view
          </Link>

          <form action={logoutAdminAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 text-[12px] bg-white/10 hover:bg-[#C4153B] text-[#F5F5F7] px-3 h-8 rounded-full pressable transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
