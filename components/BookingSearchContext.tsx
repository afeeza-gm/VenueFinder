'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { SlotAvailabilityItem } from './SlotBar';

export interface SearchState {
  region: string; // 'ALL' | 'ZONE_A' | 'ZONE_B' | 'ZONE_C' | 'ZONE_D' | 'OTHER_CITY'
  date: string; // YYYY-MM-DD or ''
  guests: number; // 0 = any
  query: string;
  locality: string; // 'ALL' or clean locality name
  sortBy: 'featured' | 'price-asc' | 'price-desc' | 'capacity-desc';
  language: 'en' | 'kn';
  currency: 'INR';
  /** Map of venueId -> real slot availability fetched for `date` */
  availabilityByVenue: Record<string, SlotAvailabilityItem[]>;
  loadingAvailability: boolean;
  /** True when the hero search bar has scrolled out of view and docks into the 48px header */
  isSearchDocked: boolean;
}

interface SearchContextValue extends SearchState {
  setRegion: (region: string) => void;
  setDate: (date: string) => void;
  setGuests: (guests: number) => void;
  setQuery: (query: string) => void;
  setLocality: (locality: string) => void;
  setSortBy: (sort: SearchState['sortBy']) => void;
  setLanguage: (lang: 'en' | 'kn') => void;
  setIsSearchDocked: (docked: boolean) => void;
  clearFilters: () => void;
  fetchAvailabilityForVenues: (date: string, venueIds: string[]) => Promise<void>;
  registerVenueIds: (ids: string[]) => void;
  scrollToExplore: () => void;
  heroDockedTriggerRef: React.RefObject<HTMLDivElement | null>;
}

const SearchStateContext = createContext<SearchContextValue | null>(null);

export function SearchStateProvider({ children }: { children: React.ReactNode }) {
  const [region, setRegionRaw] = useState('ALL');
  const [date, setDateRaw] = useState('');
  const [guests, setGuests] = useState(0);
  const [query, setQuery] = useState('');
  const [locality, setLocality] = useState('ALL');
  const [sortBy, setSortBy] = useState<SearchState['sortBy']>('featured');
  const [language, setLanguage] = useState<'en' | 'kn'>('en');
  const [availabilityByVenue, setAvailabilityByVenue] = useState<
    Record<string, SlotAvailabilityItem[]>
  >({});
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [isSearchDocked, setIsSearchDocked] = useState(false);

  const venueIdsRef = useRef<string[]>([]);
  const fetchTokenRef = useRef(0);
  const heroDockedTriggerRef = useRef<HTMLDivElement | null>(null);

  const setRegion = useCallback((next: string) => {
    setRegionRaw(next);
    setLocality('ALL');
  }, []);

  const fetchAvailabilityForVenues = useCallback(async (targetDate: string, venueIds: string[]) => {
    if (!targetDate || venueIds.length === 0) {
      setAvailabilityByVenue({});
      setLoadingAvailability(false);
      return;
    }

    const token = ++fetchTokenRef.current;
    setLoadingAvailability(true);

    try {
      const entries = await Promise.all(
        venueIds.map(async (id) => {
          try {
            const res = await fetch(
              `/api/availability?date=${encodeURIComponent(targetDate)}&venueId=${encodeURIComponent(id)}`
            );
            if (!res.ok) return [id, null] as const;
            const data = await res.json();
            return [id, (data?.slots || []) as SlotAvailabilityItem[]] as const;
          } catch {
            return [id, null] as const;
          }
        })
      );

      if (token !== fetchTokenRef.current) return;

      const map: Record<string, SlotAvailabilityItem[]> = {};
      for (const [id, slots] of entries) {
        if (slots) map[id] = slots;
      }
      setAvailabilityByVenue(map);
    } finally {
      if (token === fetchTokenRef.current) {
        setLoadingAvailability(false);
      }
    }
  }, []);

  const registerVenueIds = useCallback(
    (ids: string[]) => {
      venueIdsRef.current = ids;
    },
    []
  );

  const setDate = useCallback(
    (nextDate: string) => {
      setDateRaw(nextDate);
      if (!nextDate) {
        fetchTokenRef.current++;
        setAvailabilityByVenue({});
        setLoadingAvailability(false);
        return;
      }
      if (venueIdsRef.current.length > 0) {
        void fetchAvailabilityForVenues(nextDate, venueIdsRef.current);
      }
    },
    [fetchAvailabilityForVenues]
  );

  const clearFilters = useCallback(() => {
    setRegionRaw('ALL');
    setLocality('ALL');
    setGuests(0);
    setQuery('');
    setSortBy('featured');
  }, []);

  const scrollToExplore = useCallback(() => {
    const el = document.getElementById('venues-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // Update <html lang> when language toggles
  useEffect(() => {
    document.documentElement.lang = language === 'kn' ? 'kn' : 'en';
  }, [language]);

  const value = useMemo<SearchContextValue>(
    () => ({
      region,
      date,
      guests,
      query,
      locality,
      sortBy,
      language,
      currency: 'INR',
      availabilityByVenue,
      loadingAvailability,
      isSearchDocked,
      setRegion,
      setDate,
      setGuests,
      setQuery,
      setLocality,
      setSortBy,
      setLanguage,
      setIsSearchDocked,
      clearFilters,
      fetchAvailabilityForVenues,
      registerVenueIds,
      scrollToExplore,
      heroDockedTriggerRef,
    }),
    [
      region,
      date,
      guests,
      query,
      locality,
      sortBy,
      language,
      availabilityByVenue,
      loadingAvailability,
      isSearchDocked,
      setRegion,
      setDate,
      clearFilters,
      fetchAvailabilityForVenues,
      registerVenueIds,
      scrollToExplore,
    ]
  );

  return (
    <SearchStateContext.Provider value={value}>
      {children}
    </SearchStateContext.Provider>
  );
}

export function useSearchState() {
  const ctx = useContext(SearchStateContext);
  if (!ctx) {
    throw new Error('useSearchState must be used within SearchStateProvider');
  }
  return ctx;
}
