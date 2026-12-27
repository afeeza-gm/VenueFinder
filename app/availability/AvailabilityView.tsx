'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ArrowRight,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import { TimeSlot, Hall, Facility } from '@/types';
import SlotBar from '@/components/SlotBar';

interface AvailabilityViewProps {
  venues: Array<Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }>;
  initialVenueId: string;
  initialYear: number;
  initialMonth: number;
  initialCalendar: Array<{
    date: string;
    day: number;
    status: 'AVAILABLE' | 'PARTIAL' | 'BOOKED' | 'MAINTENANCE';
  }>;
  initialDayAvailability?: any;
}

export default function AvailabilityView({
  venues,
  initialVenueId,
  initialYear,
  initialMonth,
  initialCalendar,
  initialDayAvailability,
}: AvailabilityViewProps) {
  const [selectedVenueId, setSelectedVenueId] = useState<string>(initialVenueId);
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [currentYear, setCurrentYear] = useState(initialYear);
  const [currentMonth, setCurrentMonth] = useState(initialMonth);
  const [calendarData, setCalendarData] = useState(initialCalendar);
  const [selectedDate, setSelectedDate] = useState<string>(
    initialDayAvailability?.date || new Date().toISOString().split('T')[0]
  );
  const [dayDetails, setDayDetails] = useState<any>(initialDayAvailability || null);
  const [loadingDate, setLoadingDate] = useState(false);
  const [loadingMonth, setLoadingMonth] = useState(false);

  const distinctLocations = Array.from(new Set(venues.map((v) => v.location)));
  const filteredVenues =
    locationFilter === 'ALL'
      ? venues
      : venues.filter((v) => v.location.toLowerCase().includes(locationFilter.toLowerCase()));

  const currentVenue = venues.find((v) => v.id === selectedVenueId) || venues[0];
  const activeSlots = currentVenue?.timeSlots || [];

  const handleVenueChange = async (venueId: string) => {
    setSelectedVenueId(venueId);
    setLoadingDate(true);
    setLoadingMonth(true);
    try {
      const [monthRes, dateRes] = await Promise.all([
        fetch(`/api/availability/month?year=${currentYear}&month=${currentMonth}&venueId=${venueId}`),
        fetch(`/api/availability?date=${selectedDate}&venueId=${venueId}`),
      ]);
      if (monthRes.ok) setCalendarData(await monthRes.json());
      if (dateRes.ok) setDayDetails(await dateRes.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDate(false);
      setLoadingMonth(false);
    }
  };

  const fetchDateAvailability = async (dateStr: string) => {
    setSelectedDate(dateStr);
    setLoadingDate(true);
    try {
      const res = await fetch(`/api/availability?date=${dateStr}&venueId=${selectedVenueId}`);
      if (res.ok) setDayDetails(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDate(false);
    }
  };

  const loadMonth = async (y: number, m: number) => {
    setLoadingMonth(true);
    try {
      const res = await fetch(`/api/availability/month?year=${y}&month=${m}&venueId=${selectedVenueId}`);
      if (res.ok) setCalendarData(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMonth(false);
    }
  };

  const handlePrevMonth = () => {
    let nextY = currentYear;
    let nextM = currentMonth - 1;
    if (nextM < 1) {
      nextM = 12;
      nextY--;
    }
    setCurrentYear(nextY);
    setCurrentMonth(nextM);
    void loadMonth(nextY, nextM);
  };

  const handleNextMonth = () => {
    let nextY = currentYear;
    let nextM = currentMonth + 1;
    if (nextM > 12) {
      nextM = 1;
      nextY++;
    }
    setCurrentYear(nextY);
    setCurrentMonth(nextM);
    void loadMonth(nextY, nextM);
  };

  const monthName = new Date(currentYear, currentMonth - 1).toLocaleString('en-IN', {
    month: 'long',
  });

  const getStatusDot = (status: string) => {
    switch (status) {
      case 'AVAILABLE':
        return 'bg-areca';
      case 'PARTIAL':
        return 'bg-marigold';
      case 'BOOKED':
        return 'bg-muted';
      case 'MAINTENANCE':
        return 'bg-ink/40';
      default:
        return 'bg-rule-strong';
    }
  };

  return (
    <div className="bg-white text-ink py-10 md:py-16">
      <div className="venuo-container space-y-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-rule">
          <div className="space-y-2 max-w-2xl">
            <h1 className="type-section text-ink">Availability</h1>
            <p className="text-[17px] text-grey">
              {currentVenue?.name}
            </p>
            <p className="text-[14px] text-grey flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-ink font-medium">
                <MapPin className="w-3.5 h-3.5 text-areca" aria-hidden="true" />
                {currentVenue?.location}
              </span>
              <span aria-hidden="true">·</span>
              <span className="num">Up to {currentVenue?.capacity.toLocaleString('en-IN')} guests</span>
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-nowrap items-center gap-3 w-full lg:w-auto">
            <select
              value={locationFilter}
              onChange={(e) => {
                setLocationFilter(e.target.value);
                const matching =
                  e.target.value === 'ALL'
                    ? venues
                    : venues.filter((v) => v.location.toLowerCase().includes(e.target.value.toLowerCase()));
                if (matching.length > 0 && !matching.some((m) => m.id === selectedVenueId)) {
                  void handleVenueChange(matching[0].id);
                }
              }}
              aria-label="Filter by locality"
              className="venuo-input w-full sm:w-[220px] truncate rounded-full px-4 text-[14px] cursor-pointer"
            >
              <option value="ALL">All localities</option>
              {distinctLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc.split(',').slice(0, 2).join(', ')}
                </option>
              ))}
            </select>

            <select
              value={selectedVenueId}
              onChange={(e) => void handleVenueChange(e.target.value)}
              aria-label="Select hall"
              className="venuo-input w-full sm:w-[260px] truncate rounded-full px-4 text-[14px] cursor-pointer"
            >
              {filteredVenues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Calendar grid */}
          <div className="lg:col-span-7 bg-mist rounded-[24px] p-5 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[22px] font-semibold text-ink num">
                {monthName} {currentYear}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  className="w-10 h-10 rounded-full bg-white hover:bg-paper-3 inline-flex items-center justify-center pressable cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Next month"
                  className="w-10 h-10 rounded-full bg-white hover:bg-paper-3 inline-flex items-center justify-center pressable cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-4 text-[12px] text-grey">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-areca" />
                Free
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-marigold" />
                Partial / Held
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-muted" />
                Booked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-ink/40" />
                Maintenance
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[12px] font-medium text-grey">
              <span>Su</span>
              <span>Mo</span>
              <span>Tu</span>
              <span>We</span>
              <span>Th</span>
              <span>Fr</span>
              <span>Sa</span>
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {loadingMonth
                ? Array.from({ length: calendarData.length || 30 }).map((_, idx) => (
                    <div
                      key={`cal-skel-${idx}`}
                      className="venuo-skeleton min-h-[56px] sm:min-h-[68px] rounded-[14px]"
                    />
                  ))
                : calendarData.map((item) => {
                const isSelected = selectedDate === item.date;
                return (
                  <button
                    key={item.date}
                    type="button"
                    onClick={() => void fetchDateAvailability(item.date)}
                    className={`min-h-[56px] sm:min-h-[68px] p-2 rounded-[14px] text-left flex flex-col justify-between pressable cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-ink text-white'
                        : 'bg-white text-ink hover:bg-paper-3/70'
                    }`}
                  >
                    <span className="text-[14px] font-medium num">{item.day}</span>
                    <span className="flex items-center gap-1">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isSelected && item.status === 'AVAILABLE'
                            ? 'bg-areca-dark'
                            : getStatusDot(item.status)
                        }`}
                      />
                      <span
                        className={`hidden sm:inline text-[10px] truncate ${
                          isSelected ? 'text-white/75' : 'text-grey'
                        }`}
                      >
                        {item.status === 'AVAILABLE'
                          ? 'Free'
                          : item.status === 'PARTIAL'
                          ? 'Partial'
                          : item.status === 'BOOKED'
                          ? 'Booked'
                          : 'Maint.'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected date inspector */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 rounded-[24px] bg-mist p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-[13px] text-grey">Selected date</p>
              <h3 className="text-[24px] font-semibold text-ink num mt-0.5">
                {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </h3>
            </div>

            <SlotBar
              availability={dayDetails?.slots || null}
              loading={loadingDate}
              size="default"
              emptyLabel="No slot records for this date"
            />

            {!loadingDate && (
              <div className="divide-y divide-rule-strong/50">
                {activeSlots.map((slot) => {
                  const slotInfo = dayDetails?.slots?.find((s: any) => s.slot.id === slot.id);
                  const isAvailable = slotInfo ? slotInfo.isAvailable : true;
                  const reason = slotInfo?.statusReason || 'Free';
                  return (
                    <div key={slot.id} className="py-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[15px] font-semibold text-ink">{slot.label}</p>
                          <p className="text-[13px] text-grey num flex items-center gap-1 mt-0.5">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            {slot.startTime} – {slot.endTime}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-[16px] font-semibold text-ink num">
                            ₹{(slot.basePricePaise / 100).toLocaleString('en-IN')}
                          </p>
                          <span
                            className={`text-[11px] font-medium ${
                              isAvailable ? 'text-areca' : 'text-red'
                            }`}
                          >
                            {isAvailable ? 'Free' : reason}
                          </span>
                        </div>
                      </div>
                      {isAvailable && (
                        <div className="flex justify-end">
                          <Link
                            href={`/book?venueId=${currentVenue.id}&date=${selectedDate}&slotId=${slot.id}`}
                            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-areca hover:bg-areca-hover text-white text-[13px] font-medium pressable transition-colors"
                          >
                            Reserve slot
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <p className="text-[13px] text-grey flex items-start gap-2 pt-2">
              <ShieldCheck className="w-4 h-4 text-areca shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Approved requests hold the slot exclusively with a unique active lock key.
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
