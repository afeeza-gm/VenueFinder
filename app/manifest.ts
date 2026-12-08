import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Venuo: Community Halls & Auditoriums',
    short_name: 'Venuo',
    description:
      'Discover and book verified community halls, marriage mandapams, and cultural auditoriums across Dakshina Kannada with real-time slot availability.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ff385c',
    categories: ['lifestyle', 'events', 'business'],
    icons: [
      {
        src: '/logo.webp',
        sizes: '512x512',
        type: 'image/webp',
      },
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };
}
