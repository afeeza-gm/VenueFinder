'use client';

import { TimeSlot } from '@/types';

export type SlotBarState = 'FREE' | 'HELD' | 'BOOKED' | 'UNKNOWN';

export interface SlotAvailabilityItem {
  slot: TimeSlot;
  isAvailable: boolean;
  statusReason?: string;
}

interface SlotBarProps {
  /** Real availability array returned by /api/availability?date=&venueId= */
  availability?: SlotAvailabilityItem[] | null;
  /** Optional explicit override states (used for BookingStory demo ticket or StatusTracker) */
  explicit?: {
    morning: SlotBarState;
    evening: SlotBarState;
    fullDay?: SlotBarState;
    labelOverride?: string;
  };
  /** Visual mode for dark #1D1D1F sections */
  surface?: 'light' | 'dark';
  /** Compact mode for cards & hero bar; regular mode for tracker/detail */
  size?: 'compact' | 'default';
  /** Optional loading state while fetching real availability */
  loading?: boolean;
  /** Optional prompt text when no date is picked */
  emptyLabel?: string;
  className?: string;
}

function classifyReason(isAvailable: boolean, reason?: string): SlotBarState {
  if (isAvailable) return 'FREE';
  const r = (reason || '').toLowerCase();
  if (r.includes('hold') || r.includes('held') || r.includes('awaiting') || r.includes('pending') || r.includes('approved')) {
    return 'HELD';
  }
  return 'BOOKED';
}

function classifySlotPeriod(slot: TimeSlot): 'morning' | 'evening' | 'fullday' {
  const label = slot.label.toLowerCase();
  if (label.includes('full') || label.includes('whole') || label.includes('entire')) {
    return 'fullday';
  }
  const startHour = parseInt((slot.startTime || '08:00').split(':')[0], 10);
  const endHour = parseInt((slot.endTime || '13:00').split(':')[0], 10);
  if (endHour - startHour >= 10) return 'fullday';
  if (label.includes('evening') || label.includes('reception') || startHour >= 13) return 'evening';
  return 'morning';
}

export function deriveSlotBarStates(items?: SlotAvailabilityItem[] | null): {
  morning: SlotBarState;
  evening: SlotBarState;
  fullDay: SlotBarState;
  hasRealData: boolean;
} {
  if (!items || items.length === 0) {
    return { morning: 'UNKNOWN', evening: 'UNKNOWN', fullDay: 'UNKNOWN', hasRealData: false };
  }

  let morning: SlotBarState = 'UNKNOWN';
  let evening: SlotBarState = 'UNKNOWN';
  let fullDay: SlotBarState = 'UNKNOWN';

  for (const item of items) {
    const period = classifySlotPeriod(item.slot);
    const state = classifyReason(item.isAvailable, item.statusReason);
    if (period === 'morning') morning = state;
    else if (period === 'evening') evening = state;
    else fullDay = state;
  }

  // Infer missing halves strictly from the real data returned
  if (morning === 'UNKNOWN' && fullDay !== 'UNKNOWN') morning = fullDay;
  if (evening === 'UNKNOWN' && fullDay !== 'UNKNOWN') evening = fullDay;
  if (fullDay === 'UNKNOWN') {
    if (morning === 'FREE' && evening === 'FREE') fullDay = 'FREE';
    else if (morning === 'BOOKED' || evening === 'BOOKED') fullDay = 'BOOKED';
    else if (morning === 'HELD' || evening === 'HELD') fullDay = 'HELD';
  }

  return { morning, evening, fullDay, hasRealData: true };
}

function stateText(state: SlotBarState): string {
  if (state === 'FREE') return 'Free';
  if (state === 'HELD') return 'Held';
  if (state === 'BOOKED') return 'Booked';
  return '—';
}

function segmentClass(state: SlotBarState, surface: 'light' | 'dark'): string {
  if (state === 'FREE') {
    return surface === 'dark'
      ? 'bg-[#3FA58A] text-[#1D1D1F]'
      : 'bg-[#0E5341] text-white';
  }
  if (state === 'HELD') {
    return 'slot-held-pattern text-[#1D1D1F]';
  }
  if (state === 'BOOKED') {
    return surface === 'dark'
      ? 'bg-[#3A3A3D] text-[#F5F5F7]'
      : 'bg-[#D2D2D7] text-[#1D1D1F]';
  }
  return surface === 'dark'
    ? 'bg-white/10 text-[#A1A1A6]'
    : 'bg-[#EBEBEF] text-[#6E6E73]';
}

export default function SlotBar({
  availability,
  explicit,
  surface = 'light',
  size = 'compact',
  loading = false,
  emptyLabel = 'Pick a date to see slots',
  className = '',
}: SlotBarProps) {
  const isDark = surface === 'dark';
  const heightCls = size === 'compact' ? 'h-7 text-[11px]' : 'h-9 text-xs';
  const fullHeightCls = size === 'compact' ? 'h-5 text-[10px]' : 'h-6 text-[11px]';

  if (loading) {
    return (
      <div className={`space-y-1.5 ${className}`} aria-busy="true" aria-label="Loading slot availability">
        <div className="grid grid-cols-2 gap-1.5">
          <div className={`${heightCls} rounded-full venuo-skeleton`} />
          <div className={`${heightCls} rounded-full venuo-skeleton`} />
        </div>
        <div className={`text-[11px] ${isDark ? 'text-[#A1A1A6]' : 'text-[#6E6E73]'}`}>
          Checking live slots…
        </div>
      </div>
    );
  }

  const derived = explicit
    ? {
        morning: explicit.morning,
        evening: explicit.evening,
        fullDay:
          explicit.fullDay ??
          (explicit.morning === 'FREE' && explicit.evening === 'FREE'
            ? 'FREE'
            : explicit.morning === 'BOOKED' || explicit.evening === 'BOOKED'
            ? 'BOOKED'
            : 'HELD'),
        hasRealData: true,
      }
    : deriveSlotBarStates(availability);

  if (!derived.hasRealData) {
    return (
      <div
        className={`space-y-1.5 ${className}`}
        role="group"
        aria-label={emptyLabel}
      >
        <div className="grid grid-cols-2 gap-1.5 min-w-0">
          <div
            className={`${heightCls} min-w-0 rounded-full flex items-center justify-center font-medium truncate px-2 ${
              isDark ? 'bg-white/10 text-[#C7C7CC]' : 'bg-[#F5F5F7] text-[#6E6E73]'
            }`}
          >
            Morning
          </div>
          <div
            className={`${heightCls} min-w-0 rounded-full flex items-center justify-center font-medium truncate px-2 ${
              isDark ? 'bg-white/10 text-[#C7C7CC]' : 'bg-[#F5F5F7] text-[#6E6E73]'
            }`}
          >
            Evening
          </div>
        </div>
        <div
          className={`flex items-center justify-between gap-2 text-[11px] leading-none min-w-0 ${
            isDark ? 'text-[#A1A1A6]' : 'text-[#6E6E73]'
          }`}
        >
          <span className="truncate">Full day spans both</span>
          <span className="shrink-0 whitespace-nowrap">{emptyLabel}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`space-y-1.5 ${className}`}
      role="group"
      aria-label={`Morning ${stateText(derived.morning)}, Evening ${stateText(derived.evening)}, Full day ${stateText(derived.fullDay)}`}
    >
      {/* Morning & Evening halves */}
      <div className="grid grid-cols-2 gap-1.5">
        <div
          className={`${heightCls} px-2.5 rounded-full font-medium flex items-center justify-between gap-1 transition-colors duration-200 ${segmentClass(
            derived.morning,
            surface
          )}`}
        >
          <span className="truncate">AM</span>
          <span className="font-semibold shrink-0">{stateText(derived.morning)}</span>
        </div>
        <div
          className={`${heightCls} px-2.5 rounded-full font-medium flex items-center justify-between gap-1 transition-colors duration-200 ${segmentClass(
            derived.evening,
            surface
          )}`}
        >
          <span className="truncate">PM</span>
          <span className="font-semibold shrink-0">{stateText(derived.evening)}</span>
        </div>
      </div>

      {/* Full day spans both halves */}
      <div
        className={`${fullHeightCls} px-3 rounded-full font-medium flex items-center justify-between gap-2 transition-colors duration-200 ${segmentClass(
          derived.fullDay,
          surface
        )}`}
      >
        <span>{explicit?.labelOverride || 'Full day'}</span>
        <span className="font-semibold">{stateText(derived.fullDay)}</span>
      </div>
    </div>
  );
}
