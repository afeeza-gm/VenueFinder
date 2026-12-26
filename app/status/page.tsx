import type { Metadata } from 'next';
import StatusTracker from './StatusTracker';

export const metadata: Metadata = {
  title: 'Track Reservation Status & Pay Advance',
  description:
    'Track your community hall booking request, check administrator approval status, view the 48-hour payment hold timer, and pay your advance via Razorpay.',
  keywords: [
    'track hall booking status',
    'community hall reservation status',
    'venuo booking tracker',
    'dakshina kannada hall booking reference',
  ],
  alternates: {
    canonical: '/status',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'Track Reservation Status | Venuo',
    description:
      'Track your community hall booking request, check administrator approval status, and view the 48-hour payment hold expiration timer.',
    url: '/status',
    siteName: 'Venuo',
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: '/assets/images/sullia_navoor_ansariya_auditorium.jpg',
        width: 1200,
        height: 630,
        alt: 'Track Reservation Status on Venuo',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Track Reservation Status | Venuo',
    description:
      'Check live approval status, payment hold timer, and advance payment link for your hall booking.',
    images: ['/assets/images/sullia_navoor_ansariya_auditorium.jpg'],
  },
};

export default async function StatusPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolved = await searchParams;
  const initialReference = typeof resolved?.reference === 'string' ? resolved.reference : undefined;
  const initialPhone = typeof resolved?.phone === 'string' ? resolved.phone : undefined;

  const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://venuo.in').replace(/\/$/, '');
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Track Status', item: `${siteUrl}/status` },
    ],
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <div className="text-center max-w-xl mx-auto">
        <h1 className="text-3xl font-extrabold text-neutral-900 tracking-tight">
          Track Booking Status
        </h1>
        <p className="text-xs sm:text-sm text-neutral-600 mt-1">
          Enter your unique booking reference and registered contact number to inspect live status, approvals, and pay advance fees.
        </p>
      </div>

      <StatusTracker
        initialReference={initialReference}
        initialPhone={initialPhone}
      />
    </div>
  );
}
