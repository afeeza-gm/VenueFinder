'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  PlusCircle,
  MapPin,
  Users,
  Edit3,
  Trash2,
  ExternalLink,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Search,
  Filter,
  Clock,
  Sparkles,
  Percent,
  Check,
  X,
} from 'lucide-react';
import { Hall, Facility, TimeSlot } from '@/types';
import { deleteVenueAction, updateVendorPricingAction } from '@/app/actions/admin';

interface AdminVenuesViewProps {
  initialVenues: Array<Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }>;
}

export default function AdminVenuesView({ initialVenues }: AdminVenuesViewProps) {
  const [venues, setVenues] = useState(initialVenues);
  const [search, setSearch] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('ALL');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingPricingId, setEditingPricingId] = useState<string | null>(null);
  const [commissionInput, setCommissionInput] = useState<string>('');
  const [advanceInput, setAdvanceInput] = useState<string>('');
  const [depositRupeesInput, setDepositRupeesInput] = useState<string>('');
  const [slotPricesInput, setSlotPricesInput] = useState<Array<{ id: string; label: string; startTime: string; endTime: string; priceRupees: string }>>([]);
  const [savingPricingId, setSavingPricingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const distinctLocations = Array.from(new Set(venues.map((v) => v.location)));

  const filteredVenues = venues.filter((v) => {
    const matchesLoc = selectedLocation === 'ALL' || v.location === selectedLocation;
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      v.name.toLowerCase().includes(q) ||
      v.location.toLowerCase().includes(q) ||
      v.address.toLowerCase().includes(q);
    return matchesLoc && matchesSearch;
  });

  const handleDelete = async (venue: Hall) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to permanently delete "${venue.name}" in ${venue.location}?\n\nThis will remove the venue, its time slots, facilities, and maintenance blocks.\n\nNote: Deletion will be rejected if there are active pending or confirmed bookings.`
    );
    if (!confirmDelete) return;

    setDeletingId(venue.id);
    setErrorMsg(null);
    setSuccessMsg(null);

    const res = await deleteVenueAction(venue.id);
    setDeletingId(null);

    if (res.success) {
      setVenues((prev) => prev.filter((v) => v.id !== venue.id));
      setSuccessMsg(`Venue "${venue.name}" was successfully removed.`);
    } else {
      setErrorMsg(res.error || 'Failed to delete venue.');
    }
  };

  const startEditPricing = (venue: Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }) => {
    setEditingPricingId(venue.id);
    setCommissionInput(String(venue.commissionPercentage ?? 10));
    setAdvanceInput(String(venue.advancePercentage ?? 25));
    setDepositRupeesInput(String((venue.cleaningDepositPaise ?? 500000) / 100));
    setSlotPricesInput(
      venue.timeSlots.map((s) => ({
        id: s.id,
        label: s.label,
        startTime: s.startTime,
        endTime: s.endTime,
        priceRupees: String(s.basePricePaise / 100),
      }))
    );
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSavePricing = async (venue: Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }) => {
    const parsedCommission = parseFloat(commissionInput);
    const parsedAdvance = parseFloat(advanceInput);
    const parsedDeposit = parseFloat(depositRupeesInput);

    if (Number.isNaN(parsedCommission) || parsedCommission < 0 || parsedCommission > 100) {
      setErrorMsg('Commission percentage must be between 0 and 100.');
      return;
    }
    if (Number.isNaN(parsedAdvance) || parsedAdvance < 0 || parsedAdvance > 100) {
      setErrorMsg('Advance due percentage must be between 0 and 100.');
      return;
    }
    if (Number.isNaN(parsedDeposit) || parsedDeposit < 0) {
      setErrorMsg('Cleaning deposit must be 0 or greater.');
      return;
    }

    const formattedSlots = slotPricesInput.map((s) => {
      const priceNum = parseFloat(s.priceRupees);
      return {
        id: s.id,
        label: s.label,
        startTime: s.startTime,
        endTime: s.endTime,
        basePricePaise: Number.isNaN(priceNum) || priceNum < 0 ? 0 : Math.round(priceNum * 100),
      };
    });

    setSavingPricingId(venue.id);
    setErrorMsg(null);
    setSuccessMsg(null);

    const res = await updateVendorPricingAction(venue.id, {
      commissionPercentage: parsedCommission,
      advancePercentage: parsedAdvance,
      cleaningDepositPaise: Math.round(parsedDeposit * 100),
      timeSlots: formattedSlots.length > 0 ? formattedSlots : undefined,
    });
    setSavingPricingId(null);

    if (res.success && res.venue) {
      setVenues((prev) =>
        prev.map((v) =>
          v.id === venue.id
            ? {
                ...v,
                commissionPercentage: res.venue!.commissionPercentage,
                advancePercentage: res.venue!.advancePercentage,
                cleaningDepositPaise: res.venue!.cleaningDepositPaise,
                timeSlots: res.venue!.timeSlots || v.timeSlots,
              }
            : v
        )
      );
      setEditingPricingId(null);
      setSuccessMsg(
        `Updated pricing for "${venue.name}": ${res.venue.advancePercentage}% advance, ₹${((res.venue.cleaningDepositPaise ?? 0) / 100).toLocaleString('en-IN')} deposit, ${res.venue.commissionPercentage}% commission.`
      );
    } else {
      setErrorMsg(res.error || 'Failed to update venue pricing.');
    }
  };

  const totalCapacity = venues.reduce((acc, v) => acc + v.capacity, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Header */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1D1D1F] tracking-tight">
            Venues & Halls Manager
          </h1>
          <p className="text-xs text-[#6E6E73] mt-0.5">
            Add new halls by location, update tariffs and amenities, manage time slots, or remove venues.
          </p>
        </div>

        <Link
          href="/admin/venues/new"
          className="inline-flex items-center space-x-1.5 bg-[#0E5341] hover:bg-[#0A4032] text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors shadow-xs"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add New Venue</span>
        </Link>
      </div>

      {/* KPI Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5E5EA] p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6E6E73] uppercase">Total Managed Venues</div>
          <div className="text-3xl font-extrabold text-[#1D1D1F] mt-2">{venues.length}</div>
          <div className="text-[11px] text-[#6E6E73] mt-1">Active community halls</div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E5EA] p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6E6E73] uppercase">Locations Covered</div>
          <div className="text-3xl font-extrabold text-[#0E5341] mt-2">{distinctLocations.length}</div>
          <div className="text-[11px] text-[#6E6E73] mt-1">Localities across city</div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E5EA] p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6E6E73] uppercase">Combined Guest Capacity</div>
          <div className="text-3xl font-extrabold text-[#0E5341] mt-2">{totalCapacity.toLocaleString()}</div>
          <div className="text-[11px] text-[#6E6E73] mt-1">Max simultaneous capacity</div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-[#C4153B]/10 border border-[#C4153B]/30 text-[#C4153B] text-xs rounded-xl flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-[#E7F0ED] border border-[#B9D1C9] text-[#0E5341] text-xs rounded-xl flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0E5341]" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Search & Location Filter Bar */}
      <div className="bg-white rounded-2xl border border-[#E5E5EA] p-4 shadow-xs flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-center space-x-2 flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6E6E73]" />
          <input
            type="text"
            placeholder="Search venue by name, area or address..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs py-1.5 focus:outline-none"
          />
        </div>

        <div className="flex items-center space-x-2">
          <MapPin className="w-4 h-4 text-[#0E5341]" />
          <select
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="text-xs font-semibold bg-[#F5F5F7] border border-[#E5E5EA] rounded-lg px-2.5 py-1.5 focus:outline-none"
          >
            <option value="ALL">All Locations ({venues.length})</option>
            {distinctLocations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Venues Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredVenues.map((venue) => {
          const minPrice = venue.timeSlots.length
            ? Math.min(...venue.timeSlots.map((s) => s.basePricePaise))
            : 0;

          return (
            <div
              key={venue.id}
              className="bg-white rounded-3xl border border-[#E5E5EA] overflow-hidden shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="relative h-44 w-full bg-[#F5F5F7]">
                  <img
                    src={
                      venue.imageUrl ||
                      'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200&auto=format&fit=crop'
                    }
                    alt={venue.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 bg-neutral-950/80 backdrop-blur-md text-white text-[11px] font-semibold px-2 py-0.5 rounded-lg flex items-center space-x-1">
                    <MapPin className="w-3 h-3 text-[#3FA58A]" />
                    <span>{venue.location}</span>
                  </div>
                </div>

                <div className="p-5 space-y-3">
                  <div>
                    <h3 className="font-bold text-[#1D1D1F] text-base">{venue.name}</h3>
                    <p className="text-xs text-[#6E6E73] line-clamp-2 mt-1">
                      {venue.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-[11px] bg-[#F5F5F7] p-2.5 rounded-xl border border-[#E5E5EA] text-center">
                    <div>
                      <span className="text-[#6E6E73] block">From</span>
                      <strong className="text-[#0E5341]">₹{(minPrice / 100).toLocaleString('en-IN')}</strong>
                    </div>
                    <div>
                      <span className="text-[#6E6E73] block">Advance</span>
                      <strong className="text-[#0E5341]">{venue.advancePercentage ?? 25}%</strong>
                    </div>
                    <div>
                      <span className="text-[#6E6E73] block">Deposit</span>
                      <strong className="text-[#1D1D1F]">
                        ₹{((venue.cleaningDepositPaise ?? 500000) / 100).toLocaleString('en-IN')}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#6E6E73] block">Commission</span>
                      <strong className="text-[#0E5341]">{venue.commissionPercentage ?? 10}%</strong>
                    </div>
                  </div>

                  {/* Inline Vendor Pricing, Deposit & Commission Editor */}
                  <div className="bg-[#F4A900]/12/60 border border-[#F4A900]/40/70 rounded-xl p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-1.5 text-[11px] font-semibold text-[#1D1D1F]">
                        <Percent className="w-3.5 h-3.5 text-[#0E5341] shrink-0" />
                        <span>Tariff, Advance, Deposit & Commission</span>
                      </div>

                      {editingPricingId === venue.id ? (
                        <div className="flex items-center space-x-1">
                          <button
                            type="button"
                            disabled={savingPricingId === venue.id}
                            onClick={() => handleSavePricing(venue)}
                            className="inline-flex items-center space-x-1 px-2 py-1 bg-[#0E5341] hover:bg-[#0A4032] text-white text-[11px] font-semibold rounded-lg transition-colors disabled:opacity-50"
                            title="Save Pricing"
                          >
                            <Check className="w-3 h-3" />
                            <span>{savingPricingId === venue.id ? 'Saving...' : 'Save'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPricingId(null)}
                            className="p-1 bg-neutral-200 hover:bg-neutral-300 text-[#1D1D1F] rounded-lg transition-colors"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEditPricing(venue)}
                          className="inline-flex items-center space-x-1 text-[11px] font-bold text-[#1D1D1F] hover:text-amber-950 bg-white hover:bg-[#F4A900]/20 px-2.5 py-1 rounded-lg border border-[#F4A900] transition-colors"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit Pricing</span>
                        </button>
                      )}
                    </div>

                    {editingPricingId === venue.id && (
                      <div className="pt-2 border-t border-[#F4A900]/40/60 space-y-2 text-[11px]">
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] font-semibold text-[#6E6E73] mb-0.5">
                              Advance (%)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.01"
                              value={advanceInput}
                              onChange={(e) => setAdvanceInput(e.target.value)}
                              className="w-full px-2 py-1 text-xs font-bold text-[#0E5341] bg-white border border-[#F4A900] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0E5341]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-[#6E6E73] mb-0.5">
                              Deposit (₹)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={depositRupeesInput}
                              onChange={(e) => setDepositRupeesInput(e.target.value)}
                              className="w-full px-2 py-1 text-xs font-bold text-[#1D1D1F] bg-white border border-[#F4A900] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0E5341]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-[#6E6E73] mb-0.5">
                              Commission (%)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.01"
                              value={commissionInput}
                              onChange={(e) => setCommissionInput(e.target.value)}
                              className="w-full px-2 py-1 text-xs font-bold text-[#0E5341] bg-white border border-[#F4A900] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0E5341]"
                            />
                          </div>
                        </div>

                        {slotPricesInput.length > 0 && (
                          <div className="space-y-1">
                            <span className="block text-[10px] font-semibold text-[#6E6E73]">
                              Slot Base Tariffs (₹)
                            </span>
                            {slotPricesInput.map((sp, idx) => (
                              <div key={sp.id} className="flex items-center justify-between gap-2">
                                <span className="text-[10px] text-[#1D1D1F] truncate flex-1">{sp.label}</span>
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={sp.priceRupees}
                                  onChange={(e) =>
                                    setSlotPricesInput((prev) =>
                                      prev.map((item, i) =>
                                        i === idx ? { ...item, priceRupees: e.target.value } : item
                                      )
                                    )
                                  }
                                  className="w-24 px-2 py-1 text-xs font-bold text-[#1D1D1F] bg-white border border-[#F4A900] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0E5341]"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="text-[11px] text-[#6E6E73] space-y-0.5">
                    <div className="truncate"><strong>Address:</strong> {venue.address}</div>
                    <div><strong>Contact:</strong> {venue.contactPhone}</div>
                  </div>
                </div>
              </div>

              <div className="p-5 pt-0 border-t border-[#E5E5EA] mt-4 flex items-center justify-between gap-2">
                <div className="flex items-center space-x-1">
                  <Link
                    href={`/venues/${venue.id}`}
                    target="_blank"
                    className="text-[#6E6E73] hover:text-[#1D1D1F] p-1.5 rounded-lg hover:bg-[#F5F5F7] text-xs font-semibold inline-flex items-center space-x-1"
                    title="View Public Page"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View</span>
                  </Link>
                  <Link
                    href={`/availability?venueId=${venue.id}`}
                    target="_blank"
                    className="text-[#0E5341] hover:text-[#1D1D1F] p-1.5 rounded-lg hover:bg-[#F4A900]/12 text-xs font-semibold inline-flex items-center space-x-1"
                    title="Inspect Calendar"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Calendar</span>
                  </Link>
                </div>

                <div className="flex items-center space-x-2">
                  <Link
                    href={`/admin/venues/${venue.id}/edit`}
                    className="inline-flex items-center space-x-1 text-xs font-semibold text-[#1D1D1F] bg-[#F5F5F7] hover:bg-neutral-200 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </Link>

                  <button
                    type="button"
                    disabled={deletingId === venue.id}
                    onClick={() => handleDelete(venue)}
                    className="inline-flex items-center space-x-1 text-xs font-semibold text-[#C4153B] hover:text-[#C4153B] bg-[#C4153B]/10 hover:bg-[#C4153B]/15 px-3 py-1.5 rounded-lg transition-colors border border-[#C4153B]/30 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deletingId === venue.id ? 'Deleting...' : 'Delete'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
