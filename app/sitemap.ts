import type { MetadataRoute } from 'next';
import { dbService } from '@/lib/db/store';
import { formatImageUrl } from '@/lib/venue-utils';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://venuo.in').replace(/\/$/, '');
  const now = new Date();

  let venueUrls: MetadataRoute.Sitemap = [];
  try {
    const venues = await dbService.getHalls();
    venueUrls = venues.map((v) => {
      const rawImg = formatImageUrl(v.imageUrl);
      const absoluteImg = rawImg.startsWith('http')
        ? rawImg
        : `${baseUrl}${rawImg.startsWith('/') ? rawImg : `/${rawImg}`}`;

      return {
        url: `${baseUrl}/venues/${v.id}`,
        lastModified: now,
        changeFrequency: 'weekly' as const,
        priority: 0.9,
        images: [absoluteImg],
      };
    });
  } catch (err) {
    console.error('Error generating sitemap for venues:', err);
  }

  const staticUrls: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: 'daily' as const,
      priority: 1.0,
    },
    {
      url: `${baseUrl}/availability`,
      lastModified: now,
      changeFrequency: 'daily' as const,
      priority: 0.9,
    },
    {
      url: `${baseUrl}/book`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/status`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    },
  ];

  return [...staticUrls, ...venueUrls];
}
