import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Figtree, IBM_Plex_Mono, Noto_Sans_Kannada } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { SearchStateProvider } from '@/components/BookingSearchContext';

const plusJakarta = Plus_Jakarta_Sans({
  variable: '--font-plus-jakarta',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  display: 'swap',
});

const figtree = Figtree({
  variable: '--font-figtree',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: '--font-ibm-plex-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
});

const notoSansKannada = Noto_Sans_Kannada({
  variable: '--font-kannada',
  subsets: ['kannada'],
  weight: ['400', '500', '600'],
  display: 'swap',
});

const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://venuo.in').replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Venuo — Your date, held. Community halls in Dakshina Kannada',
    template: '%s | Venuo',
  },
  description:
    'Check real morning, evening, and full-day availability for community halls, marriage mandapams, and auditoriums across Dakshina Kannada.',
  keywords: [
    'community hall booking',
    'marriage halls dakshina kannada',
    'auditorium booking sullia',
    'kalyana mantapa puttur',
    'wedding venues mangalore',
    'samudaya bhavana booking karnataka',
    'hall reservation online',
    'marriage mandapam bantwal',
    'venuo',
  ],
  authors: [{ name: 'Venuo Karnataka' }],
  creator: 'Venuo',
  publisher: 'Venuo',
  applicationName: 'Venuo',
  category: 'Event Planning & Venue Booking',
  referrer: 'origin-when-cross-origin',
  icons: {
    icon: [
      { url: '/logo.webp', type: 'image/webp' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: [{ url: '/logo.webp', type: 'image/webp' }],
    shortcut: '/logo.webp',
  },
  formatDetection: {
    email: false,
    address: true,
    telephone: true,
  },
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Venuo: Your date, held. Community Halls in Dakshina Kannada',
    description:
      'Check live morning, evening, and full-day slot availability for verified community halls across Sullia, Puttur, Bantwal, and Mangalore.',
    url: '/',
    siteName: 'Venuo',
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: '/assets/images/mangalore_maravoor_shoolin_palace.jpg',
        width: 1200,
        height: 630,
        alt: 'Venuo Community Halls & Marriage Auditoriums in Dakshina Kannada',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Venuo: Your date, held.',
    description:
      'Book verified community halls and auditoriums across Dakshina Kannada.',
    images: ['/assets/images/mangalore_maravoor_shoolin_palace.jpg'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${siteUrl}/#organization`,
  name: 'Venuo',
  legalName: 'Venuo Community Venues Network',
  description:
    'Online community hall, kalyana mantapa, and auditorium reservation platform across Sullia, Puttur, Bantwal, and Mangalore in Dakshina Kannada.',
  url: siteUrl,
  logo: `${siteUrl}/logo.webp`,
  areaServed: [
    { '@type': 'City', name: 'Mangalore' },
    { '@type': 'City', name: 'Puttur' },
    { '@type': 'City', name: 'Sullia' },
    { '@type': 'City', name: 'Bantwal' },
    { '@type': 'AdministrativeArea', name: 'Dakshina Kannada, Karnataka, India' },
  ],
};

const webSiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${siteUrl}/#website`,
  name: 'Venuo',
  url: siteUrl,
  publisher: { '@id': `${siteUrl}/#organization` },
  inLanguage: 'en-IN',
  potentialAction: {
    '@type': 'SearchAction',
    target: `${siteUrl}/?search={search_term_string}`,
    'query-input': 'required name=search_term_string',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${figtree.variable} ${ibmPlexMono.variable} ${notoSansKannada.variable} h-full antialiased`}
    >
      <head>
        <meta name="theme-color" content="#FFFFFF" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(webSiteJsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-white text-ink font-sans">
        <SearchStateProvider>
          <Navbar />
          <main className="flex-1 min-w-0">{children}</main>
          <Footer />
        </SearchStateProvider>
      </body>
    </html>
  );
}
