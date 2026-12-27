export interface ZoneConfig {
  id: string;
  code: string;
  title: string;
  shortLabel: string;
  badgeClass: string;
  pillClass: string;
  accentBg: string;
}

const NON_DK_CITIES: Array<{ match: string; label: string }> = [
  { match: 'bengaluru', label: 'Bengaluru' },
  { match: 'bangalore', label: 'Bengaluru' },
  { match: 'udupi', label: 'Udupi' },
  { match: 'manipal', label: 'Udupi' },
  { match: 'mysuru', label: 'Mysuru' },
  { match: 'mysore', label: 'Mysuru' },
  { match: 'hubballi', label: 'Hubballi' },
  { match: 'belagavi', label: 'Belagavi' },
  { match: 'shivamogga', label: 'Shivamogga' },
  { match: 'davanagere', label: 'Davanagere' },
  { match: 'tumakuru', label: 'Tumakuru' },
];

export function getVenueZone(venue: {
  id: string;
  location?: string;
  name?: string;
  address?: string;
}): ZoneConfig {
  const loc = `${venue.id} ${venue.name || ''} ${venue.location || ''} ${venue.address || ''}`.toLowerCase();

  if (
    loc.includes('ansariya') ||
    loc.includes('kvg') ||
    loc.includes('sullia') ||
    loc.includes('navoor') ||
    loc.includes('aletty')
  ) {
    return {
      id: 'ZONE_A',
      code: 'Sullia',
      title: 'Sullia',
      shortLabel: 'Sullia',
      badgeClass: 'bg-mist text-ink',
      pillClass: 'bg-ink text-white',
      accentBg: 'bg-mist',
    };
  }

  if (
    loc.includes('janapriya') ||
    loc.includes('indian') ||
    loc.includes('sagar') ||
    loc.includes('netlamudnur') ||
    loc.includes('neralkatte') ||
    loc.includes('panemangalore') ||
    loc.includes('narikombu') ||
    loc.includes('bantwal') ||
    (loc.includes('mani') && !loc.includes('mangalore') && !loc.includes('mangaluru'))
  ) {
    return {
      id: 'ZONE_C',
      code: 'Bantwal',
      title: 'Bantwal & Highway',
      shortLabel: 'Bantwal',
      badgeClass: 'bg-mist text-ink',
      pillClass: 'bg-ink text-white',
      accentBg: 'bg-mist',
    };
  }

  if (
    loc.includes('okkaliga') ||
    loc.includes('havyaka') ||
    loc.includes('puttur') ||
    loc.includes('tenkila') ||
    loc.includes('bannur')
  ) {
    return {
      id: 'ZONE_B',
      code: 'Puttur',
      title: 'Puttur',
      shortLabel: 'Puttur',
      badgeClass: 'bg-mist text-ink',
      pillClass: 'bg-ink text-white',
      accentBg: 'bg-mist',
    };
  }

  // Flagged data issue safeguard: display actual city instead of mislabeling as Mangalore
  const externalCity = NON_DK_CITIES.find((c) => loc.includes(c.match));
  if (externalCity && !loc.includes('mangalore') && !loc.includes('mangaluru')) {
    return {
      id: 'OTHER_CITY',
      code: externalCity.label,
      title: externalCity.label,
      shortLabel: externalCity.label,
      badgeClass: 'bg-mist text-ink',
      pillClass: 'bg-ink text-white',
      accentBg: 'bg-mist',
    };
  }

  return {
    id: 'ZONE_D',
    code: 'Mangalore',
    title: 'Mangalore',
    shortLabel: 'Mangalore',
    badgeClass: 'bg-mist text-ink',
    pillClass: 'bg-ink text-white',
    accentBg: 'bg-mist',
  };
}

export const OPTIMIZABLE_IMAGE_HOSTS = [
  'images.unsplash.com',
  'res.cloudinary.com',
  'upload.wikimedia.org',
] as const;

export function formatImageUrl(url?: string): string {
  if (!url) {
    return '/assets/images/mangalore_maravoor_shoolin_palace.jpg';
  }
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/')) {
    return url;
  }
  return `/${url}`;
}

export function isOptimizableImageUrl(src?: string): boolean {
  if (!src) return false;
  if (src.startsWith('/') && !src.startsWith('//')) return true;
  try {
    const parsed = new URL(src);
    return (
      parsed.protocol === 'https:' &&
      OPTIMIZABLE_IMAGE_HOSTS.includes(
        parsed.hostname as (typeof OPTIMIZABLE_IMAGE_HOSTS)[number]
      )
    );
  } catch {
    return false;
  }
}

export function formatShortLocality(location: string): string {
  const parts = location.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 2) return parts.join(', ');
  if (parts.length >= 4) {
    return `${parts[1]}, ${parts[2]}`;
  }
  return `${parts[0]}, ${parts[1]}`;
}

export function extractLocalityChip(location: string): string {
  const cleaned = location
    .replace(/\(.*?\)/g, '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (cleaned.length === 0) return location.trim();
  // Prefer the recognizable neighborhood over street/highway prefixes
  const first = cleaned[0];
  const looksLikeStreet = /road|highway|opposite|near|bridge|bypass|street/i.test(first);
  if (looksLikeStreet && cleaned.length >= 2) {
    return cleaned[1].replace(/^near\s+/i, '').trim();
  }
  return first;
}
