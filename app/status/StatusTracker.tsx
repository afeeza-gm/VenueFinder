'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  CreditCard,
  CheckCircle2,
  XCircle,
  Timer,
  ArrowRight,
  AlertCircle,
  MapPin,
} from 'lucide-react';
import { Booking } from '@/types';
import { lookupBookingAction, cancelBookingApplicantAction } from '@/app/actions/booking';
import SlotBar, { SlotBarState } from '@/components/SlotBar';

interface StatusTrackerProps {
  initialReference?: string;
  initialPhone?: string;
}

function deriveBookingSlots(booking: Booking): {
  morning: SlotBarState;
  evening: SlotBarState;
  fullDay: SlotBarState;
} {
  const s: SlotBarState =
    booking.status === 'CONFIRMED' || booking.status === 'COMPLETED'
      ? 'BOOKED'
      : booking.status === 'APPROVED_AWAITING_PAYMENT' || booking.status === 'PENDING'
      ? 'HELD'
      : 'FREE';
  const label = (booking.slot?.label || '').toLowerCase();
  if (label.includes('full')) return { morning: s, evening: s, fullDay: s };
  if (label.includes('evening') || label.includes('reception')) {
    return { morning: 'FREE', evening: s, fullDay: s };
  }
  return { morning: s, evening: 'FREE', fullDay: s };
}

export default function StatusTracker({ initialReference, initialPhone }: StatusTrackerProps) {
  const [reference, setReference] = useState(initialReference || '');
  const [phone, setPhone] = useState(initialPhone || '');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelResult, setCancelResult] = useState<any>(null);

  const handleLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!reference.trim() || !phone.trim()) {
      setErrorMessage('Please enter both your booking reference and registered phone number.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setCancelResult(null);

    const res = await lookupBookingAction(reference, phone);
    setIsLoading(false);

    if (res.success && res.booking) {
      setBooking(res.booking);
    } else {
      setBooking(null);
      setErrorMessage(res.error || 'No matching booking found. Please check your reference code.');
    }
  };

  useEffect(() => {
    if (initialReference && initialPhone) {
      void handleLookup();
    }
  }, [initialReference, initialPhone]);

  const handleCancelBooking = async () => {
    if (!booking) return;
    const confirmCancel = window.confirm(
      'Are you sure you want to cancel this booking? This action cannot be reversed.'
    );
    if (!confirmCancel) return;

    setCancelling(true);
    const res = await cancelBookingApplicantAction(booking.id);
    setCancelling(false);

    if (res.success) {
      setCancelResult(res.refundEligibility);
      void handleLookup();
    } else {
      alert(`Cancellation failed: ${res.error}`);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return 'bg-mist text-ink';
      case 'APPROVED_AWAITING_PAYMENT':
        return 'slot-held-pattern text-ink';
      case 'CONFIRMED':
      case 'COMPLETED':
        return 'bg-areca text-white';
      case 'REJECTED':
      case 'EXPIRED':
      case 'CANCELLED':
        return 'bg-[#C4153B]/10 text-red';
      default:
        return 'bg-mist text-grey';
    }
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleLookup}
        className="rounded-[24px] bg-mist p-6 sm:p-8 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-[13px] font-medium text-ink mb-1.5">
              Booking reference
            </span>
            <input
              type="text"
              placeholder="DK-20261028-101"
              value={reference}
              onChange={(e) => setReference(e.target.value.toUpperCase())}
              className="venuo-input bg-white num uppercase font-medium"
            />
          </label>

          <label className="block">
            <span className="block text-[13px] font-medium text-ink mb-1.5">
              Registered contact phone
            </span>
            <input
              type="tel"
              placeholder="10-digit mobile number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="venuo-input bg-white num"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={isLoading} className="btn-primary px-8">
            {isLoading ? 'Searching…' : 'Find reservation'}
          </button>
        </div>

        {errorMessage && (
          <div
            className="p-4 rounded-[12px] bg-white text-red text-[14px] flex items-center gap-2.5"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}
      </form>

      {isLoading && (
        <div className="rounded-[24px] bg-mist p-8 space-y-4">
          <div className="h-7 w-48 venuo-skeleton" />
          <div className="h-10 w-full venuo-skeleton" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="h-20 venuo-skeleton" />
            <div className="h-20 venuo-skeleton" />
            <div className="h-20 venuo-skeleton" />
            <div className="h-20 venuo-skeleton" />
          </div>
        </div>
      )}

      {!isLoading && booking && (
        <div className="rounded-[24px] bg-mist p-6 sm:p-8 space-y-8">
          <div className="flex flex-wrap justify-between items-start gap-4 pb-6 border-b border-rule-strong/60">
            <div className="space-y-1">
              <p className="text-[12px] text-grey">Booking reference</p>
              <h2 className="text-[26px] font-semibold text-ink num">
                {booking.reference}
              </h2>
              {booking.hall && (
                <p className="text-[14px] text-grey flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-areca" aria-hidden="true" />
                  <span>{booking.hall.name} · {booking.hall.location}</span>
                </p>
              )}
            </div>

            <span
              className={`text-[13px] font-semibold px-3.5 py-1.5 rounded-full ${getStatusBadge(
                booking.status
              )}`}
            >
              {booking.status.replace(/_/g, ' ')}
            </span>
          </div>

          <SlotBar explicit={deriveBookingSlots(booking)} size="default" />

          {/* Progress timeline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-[13px]">
            <div className="p-4 rounded-[16px] bg-white space-y-1">
              <div className="flex items-center gap-2 font-semibold text-areca">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>1. Requested</span>
              </div>
              <p className="text-grey">Received by hall officer</p>
            </div>

            <div className="p-4 rounded-[16px] bg-white space-y-1">
              <div
                className={`flex items-center gap-2 font-semibold ${
                  booking.status === 'REJECTED'
                    ? 'text-red'
                    : booking.status !== 'PENDING'
                    ? 'text-areca'
                    : 'text-grey'
                }`}
              >
                {booking.status === 'REJECTED' ? (
                  <XCircle className="w-4 h-4" aria-hidden="true" />
                ) : booking.status !== 'PENDING' ? (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Clock className="w-4 h-4" aria-hidden="true" />
                )}
                <span>2. Officer review</span>
              </div>
              <p className="text-grey">
                {booking.status === 'PENDING'
                  ? 'Under verification'
                  : booking.status === 'REJECTED'
                  ? 'Request declined'
                  : 'Approved & held'}
              </p>
            </div>

            <div className="p-4 rounded-[16px] bg-white space-y-1">
              <div
                className={`flex items-center gap-2 font-semibold ${
                  booking.status === 'CONFIRMED' || booking.status === 'COMPLETED'
                    ? 'text-areca'
                    : 'text-ink'
                }`}
              >
                {booking.status === 'CONFIRMED' || booking.status === 'COMPLETED' ? (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <CreditCard className="w-4 h-4 text-grey" aria-hidden="true" />
                )}
                <span>3. Advance</span>
              </div>
              <p className="text-grey num">
                {booking.status === 'CONFIRMED' || booking.status === 'COMPLETED'
                  ? `₹${((booking.advanceAmountPaise || 0) / 100).toLocaleString('en-IN')} paid`
                  : booking.status === 'APPROVED_AWAITING_PAYMENT'
                  ? 'Hold window open'
                  : 'Not yet paid'}
              </p>
            </div>

            <div className="p-4 rounded-[16px] bg-white space-y-1">
              <div
                className={`flex items-center gap-2 font-semibold ${
                  booking.status === 'CONFIRMED' || booking.status === 'COMPLETED'
                    ? 'text-areca'
                    : 'text-grey'
                }`}
              >
                {booking.status === 'CONFIRMED' || booking.status === 'COMPLETED' ? (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Calendar className="w-4 h-4" aria-hidden="true" />
                )}
                <span>4. Locked</span>
              </div>
              <p className="text-grey">
                {booking.status === 'CONFIRMED'
                  ? 'Confirmed'
                  : booking.status === 'COMPLETED'
                  ? 'Completed'
                  : 'Pending payment'}
              </p>
            </div>
          </div>

          {(booking.status === 'APPROVED_AWAITING_PAYMENT' || booking.status === 'PENDING') && (
            <div className="rounded-[20px] bg-white p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Timer className="w-5 h-5 text-ink shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h3 className="text-[17px] font-semibold text-ink">
                    {booking.status === 'APPROVED_AWAITING_PAYMENT'
                      ? 'Approved — complete advance to confirm'
                      : 'Pay advance to lock your slot immediately'}
                  </h3>
                  <p className="text-[14px] text-grey">
                    Advance due:{' '}
                    <span className="font-semibold text-ink num">
                      ₹{((booking.advanceAmountPaise || 0) / 100).toLocaleString('en-IN')}
                    </span>
                    {booking.holdExpiresAt && (
                      <span className="num">
                        {' '}
                        · Hold expires{' '}
                        {new Date(booking.holdExpiresAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <Link href={`/pay/${booking.reference}`} className="btn-primary">
                <CreditCard className="w-4 h-4" aria-hidden="true" />
                <span>
                  Pay ₹{((booking.advanceAmountPaise || 0) / 100).toLocaleString('en-IN')} via Razorpay
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          )}

          {/* Summary grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5 rounded-[20px] bg-white p-6 text-[14px]">
            <div>
              <span className="text-grey block text-[12px]">Venue</span>
              <span className="font-semibold text-ink">{booking.hall?.name || booking.hallId}</span>
            </div>
            <div>
              <span className="text-grey block text-[12px]">Event date</span>
              <span className="font-semibold text-ink num">{booking.eventDate}</span>
            </div>
            <div>
              <span className="text-grey block text-[12px]">Time slot</span>
              <span className="font-semibold text-ink">{booking.slot?.label || booking.slotId}</span>
            </div>
            <div>
              <span className="text-grey block text-[12px]">Applicant</span>
              <span className="font-semibold text-ink">{booking.applicantName}</span>
            </div>
            <div>
              <span className="text-grey block text-[12px]">Phone</span>
              <span className="font-semibold text-ink num">{booking.applicantPhone}</span>
            </div>
            <div>
              <span className="text-grey block text-[12px]">Guests</span>
              <span className="font-semibold text-ink num">{booking.guestCount}</span>
            </div>
            <div>
              <span className="text-grey block text-[12px]">Total tariff</span>
              <span className="font-semibold text-ink num">
                ₹{(booking.totalAmountPaise / 100).toLocaleString('en-IN')}
              </span>
            </div>
            <div>
              <span className="text-grey block text-[12px]">Advance required</span>
              <span className="font-semibold text-ink num">
                ₹{(booking.advanceAmountPaise / 100).toLocaleString('en-IN')}
              </span>
            </div>
            <div>
              <span className="text-grey block text-[12px]">Event type</span>
              <span className="font-semibold text-ink">{booking.eventType}</span>
            </div>
          </div>

          {!['CANCELLED', 'REJECTED', 'EXPIRED', 'COMPLETED'].includes(booking.status) && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-rule-strong/60">
              <p className="text-[13px] text-grey">
                Need to cancel? Hall refund rules apply automatically.
              </p>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelBooking}
                className="min-h-[40px] px-5 rounded-full text-[13px] font-medium text-red bg-[#C4153B]/10 hover:bg-[#C4153B]/15 pressable transition-colors cursor-pointer disabled:opacity-50"
              >
                {cancelling ? 'Cancelling…' : 'Cancel booking'}
              </button>
            </div>
          )}

          {cancelResult && (
            <div className="p-5 rounded-[16px] bg-white text-[14px] space-y-1">
              <p className="font-semibold text-red">Booking cancelled</p>
              <p className="text-grey">{cancelResult.policyNote}</p>
              {cancelResult.eligibleRefundPaise > 0 && (
                <p className="font-semibold text-ink num">
                  Eligible refund: ₹{(cancelResult.eligibleRefundPaise / 100).toLocaleString('en-IN')}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
