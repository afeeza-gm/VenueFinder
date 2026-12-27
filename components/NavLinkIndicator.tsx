'use client';

import { useLinkStatus } from 'next/link';

export default function NavLinkIndicator({ variant = 'light' }: { variant?: 'light' | 'dark' }) {
  const { pending } = useLinkStatus();

  if (!pending) {
    return null;
  }

  return (
    <>
      <span className="venuo-nav-progress" aria-hidden="true">
        <span className="venuo-nav-progress-bar" />
      </span>
      <span
        aria-hidden="true"
        className={`ml-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full animate-pulse ${
          variant === 'dark' ? 'bg-[#1D1D1F]' : 'bg-areca'
        }`}
      />
    </>
  );
}
