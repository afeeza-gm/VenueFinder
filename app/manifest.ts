import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Venuo: Community Halls & Auditoriums',
    short_name: 'Venuo',
    description:
      'Discover and book verified community halls, marriage mandapams, and cultural auditoriums across Dakshina Kannada with live slot availability.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#0E5341',
    categories: ['lifestyle', 'events', 'business'],
    icons: [
      {
        src: '/logo.webp',
        sizes: '1254x1254',
        type: 'image/webp',
      },
      {
        src: '/favicon.ico',
        sizes: '32x32',
        type: 'image/x-icon',
      },
    ],
  };
}
