'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  AlertCircle,
  XCircle,
  Hash,
  Phone,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Booking } from '@/types';
import { lookupBookingAction } from '@/app/actions/booking';
import SlotBar, { SlotBarState } from './SlotBar';

function getBookingSlotState(booking: Booking): {
  morning: SlotBarState;
  evening: SlotBarState;
  fullDay: SlotBarState;
} {
  const slotState: SlotBarState =
    booking.status === 'CONFIRMED' || booking.status === 'COMPLETED'
      ? 'BOOKED'
      : booking.status === 'APPROVED_AWAITING_PAYMENT' || booking.status === 'PENDING'
      ? 'HELD'
      : 'FREE';

  const label = (booking.slot?.label || '').toLowerCase();
  if (label.includes('full')) {
    return { morning: slotState, evening: slotState, fullDay: slotState };
  }
  if (label.includes('evening') || label.includes('reception')) {
    return { morning: 'FREE', evening: slotState, fullDay: slotState === 'FREE' ? 'FREE' : slotState };
  }
  return { morning: slotState, evening: 'FREE', fullDay: slotState === 'FREE' ? 'FREE' : slotState };
}

const LIFECYCLE_STAGES = [
  { label: 'Request submitted', desc: 'Reference code issued immediately', dot: 'bg-ink' },
  { label: 'Officer review', desc: 'Verified against hall calendar', dot: 'bg-grey' },
  { label: '48-hour exclusive hold', desc: 'Live timer while you pay advance', dot: 'bg-marigold' },
  { label: 'Confirmed & locked', desc: 'Receipt issued via Razorpay', dot: 'bg-areca' },
];

export default function HomeStatusTracker() {
  const [reference, setReference] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'found' | 'not_found'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  const holdActive =
    Boolean(booking?.holdExpiresAt) && booking?.status === 'APPROVED_AWAITING_PAYMENT';

  useEffect(() => {
    if (!holdActive) return;
    const id = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [holdActive]);

  const countdown = (() => {
    if (!holdActive || !booking?.holdExpiresAt) return { text: '', expired: false };
    const diff = new Date(booking.holdExpiresAt).getTime() - nowTs;
    if (diff <= 0) return { text: 'Hold expired', expired: true };
    const hrs = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    return {
      text: `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
      expired: false,
    };
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reference.trim() || !phone.trim()) {
      setError('Enter both your booking reference and registered phone number.');
      return;
    }
    setError(null);
    setStatus('loading');
    setBooking(null);

    const res = await lookupBookingAction(reference.trim(), phone.trim());
    if (res.success && res.booking) {
      setNowTs(Date.now());
      setBooking(res.booking);
      setStatus('found');
    } else {
      setError(res.error || 'No reservation found matching that reference and phone number.');
      setStatus('not_found');
    }
  };

  const isExpiredState =
    booking?.status === 'EXPIRED' ||
    (booking?.status === 'APPROVED_AWAITING_PAYMENT' && countdown.expired);
  const isConfirmedState =
    booking?.status === 'CONFIRMED' || booking?.status === 'COMPLETED';
  const isAwaitingPayment =
    booking?.status === 'APPROVED_AWAITING_PAYMENT' && !countdown.expired;

  const progressCount = !booking
    ? 0
    : isConfirmedState
    ? 4
    : booking.status === 'APPROVED_AWAITING_PAYMENT'
    ? 2
    : booking.status === 'PENDING'
    ? 1
    : 1;

  return (
    <section id="track-section" className="bg-mist venuo-section">
      <div className="venuo-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left column: context + lifecycle preview */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <h2 className="type-section text-ink">Track booking</h2>
              <p className="mt-3 text-[16px] text-grey leading-relaxed max-w-[40ch]">
                Enter your reference code and registered phone number to check live approval status, watch the 48-hour hold countdown, or settle your advance.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              {LIFECYCLE_STAGES.map((stage, i) => (
                <div key={stage.label} className="flex items-start gap-3.5">
                  <div className="flex flex-col items-center pt-1.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${stage.dot}`} aria-hidden="true" />
                    {i < LIFECYCLE_STAGES.length - 1 && (
                      <span className="w-px h-7 bg-rule-strong mt-1" aria-hidden="true" />
                    )}
                  </div>
                  <div className="pb-1">
                    <p className="text-[14px] font-semibold text-ink leading-tight">
                      {stage.label}
                    </p>
                    <p className="text-[13px] text-grey mt-0.5">{stage.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 text-[13px] text-grey pt-1">
              <ShieldCheck className="w-4 h-4 text-areca shrink-0" aria-hidden="true" />
              <span>Private lookup — matched to your registered phone number</span>
            </div>
          </div>

          {/* Right column: elevated lookup card + expandable live pass */}
          <div className="lg:col-span-7">
            <div className="rounded-[24px] bg-white border border-rule/80 p-6 md:p-8 shadow-[0_14px_40px_rgba(29,29,31,0.06)]">
              <div className="flex items-center justify-between gap-4 pb-5 mb-6 border-b border-rule">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-accent-soft text-areca inline-flex items-center justify-center shrink-0">
                    <Ticket className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-[17px] font-semibold text-ink leading-tight">
                      Find your reservation
                    </p>
                    <p className="text-[13px] text-grey">
                      Format: <span className="font-mono text-ink/80">DK-YYYYMMDD-XXX</span>
                    </p>
                  </div>
                </div>
                <Link
                  href="/status"
                  className="hidden sm:inline-flex items-center gap-1 text-[13px] font-medium text-areca hover:underline underline-offset-4 shrink-0"
                >
                  Full tracker
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                  <label className="sm:col-span-7 block">
                    <span className="block text-[12px] font-semibold text-ink mb-1.5">
                      Booking reference
                    </span>
                    <div className="relative">
                      <Hash
                        className="w-4 h-4 text-grey absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={reference}
                        onChange={(e) => setReference(e.target.value.toUpperCase())}
                        placeholder="DK-20261028-101"
                        aria-label="Booking reference code"
                        className="w-full h-12 pl-10 pr-4 rounded-[12px] bg-mist border border-transparent text-ink font-mono text-[15px] font-medium tracking-wider placeholder:text-grey/60 focus:outline-none focus:bg-white focus:border-areca transition-colors uppercase"
                      />
                    </div>
                  </label>

                  <label className="sm:col-span-5 block">
                    <span className="block text-[12px] font-semibold text-ink mb-1.5">
                      Phone number
                    </span>
                    <div className="relative">
                      <Phone
                        className="w-4 h-4 text-grey absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="10-digit phone"
                        aria-label="Registered phone number"
                        className="w-full h-12 pl-10 pr-4 rounded-[12px] bg-mist border border-transparent text-ink text-[15px] num placeholder:text-grey/60 focus:outline-none focus:bg-white focus:border-areca transition-colors"
                      />
                    </div>
                  </label>
                </div>

                {error && status === 'idle' && (
                  <p className="text-[13px] text-red font-medium" role="alert">
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="btn-primary px-7 w-full sm:w-auto"
                  >
                    {status === 'loading' ? 'Checking status…' : 'Check status'}
                    {status !== 'loading' && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                  </button>

                  <Link
                    href="/status"
                    className="sm:hidden btn-secondary px-0 mx-auto text-[14px]"
                  >
                    Open full tracker
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>

                  <p className="hidden sm:block text-[12px] text-grey">
                    Live database check · Instant receipt access
                  </p>
                </div>
              </form>

              {/* Expand-in-place lookup results */}
              <AnimatePresence mode="wait">
                {status === 'loading' && (
                  <motion.div
                    key="loading"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="mt-6 pt-6 border-t border-dashed border-rule-strong space-y-4"
                  >
                    <div className="h-5 w-44 venuo-skeleton" />
                    <div className="h-9 w-full venuo-skeleton" />
                    <div className="grid grid-cols-4 gap-2">
                      <div className="h-12 venuo-skeleton" />
                      <div className="h-12 venuo-skeleton" />
                      <div className="h-12 venuo-skeleton" />
                      <div className="h-12 venuo-skeleton" />
                    </div>
                  </motion.div>
                )}

                {status === 'not_found' && (
                  <motion.div
                    key="not_found"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="mt-6 pt-6 border-t border-dashed border-rule-strong"
                    role="alert"
                  >
                    <div className="rounded-[16px] bg-[#C4153B]/6 p-4 flex items-start gap-3">
                      <AlertCircle className="w-5 h-5 text-red shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-0.5">
                        <p className="text-[14px] font-semibold text-ink">No matching booking found</p>
                        <p className="text-[13px] text-grey">
                          {error || 'Double-check your reference (for example DK-20261028-101) and 10-digit phone number.'}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {status === 'found' && booking && (
                  <motion.div
                    key="found"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: 'spring', bounce: 0, duration: 0.34 }}
                    className="mt-6 pt-6 border-t border-dashed border-rule-strong space-y-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider font-semibold text-grey">
                          Reservation Pass
                        </p>
                        <p className="font-mono text-[20px] md:text-[22px] font-semibold text-ink mt-0.5">
                          {booking.reference}
                        </p>
                        {booking.hall && (
                          <p className="text-[14px] text-grey mt-0.5">
                            {booking.hall.name} · <span className="num">{booking.eventDate}</span>
                          </p>
                        )}
                      </div>

                      <span
                        className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold ${
                          isConfirmedState
                            ? 'bg-areca text-white'
                            : isAwaitingPayment
                            ? 'slot-held-pattern text-ink'
                            : isExpiredState ||
                              booking.status === 'REJECTED' ||
                              booking.status === 'CANCELLED'
                            ? 'bg-[#C4153B]/10 text-red'
                            : 'bg-mist text-ink'
                        }`}
                      >
                        {isExpiredState ? 'Expired' : booking.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    {/* Visual progress bar */}
                    <div className="grid grid-cols-4 gap-2">
                      {['Requested', 'Reviewed', 'Advance', 'Confirmed'].map((label, idx) => {
                        const completed = idx < progressCount;
                        const isRejected = idx === 1 && booking.status === 'REJECTED';
                        return (
                          <div key={label} className="space-y-1.5">
                            <div className="h-1.5 rounded-full bg-mist overflow-hidden">
                              <motion.div
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: completed || isRejected ? 1 : 0 }}
                                transition={{ duration: 0.32, delay: idx * 0.06 }}
                                className={`h-full origin-left rounded-full ${
                                  isRejected ? 'bg-red' : 'bg-areca'
                                }`}
                              />
                            </div>
                            <p className="text-[12px] font-medium text-ink flex items-center gap-1">
                              {isRejected ? (
                                <XCircle className="w-3 h-3 text-red shrink-0" />
                              ) : completed ? (
                                <CheckCircle2 className="w-3 h-3 text-areca shrink-0" />
                              ) : idx === 2 ? (
                                <CreditCard className="w-3 h-3 text-grey shrink-0" />
                              ) : (
                                <Clock className="w-3 h-3 text-grey shrink-0" />
                              )}
                              <span className="truncate">{label}</span>
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <SlotBar explicit={getBookingSlotState(booking)} size="default" />

                    {/* Hold timer / Expired / Confirmed footer banners */}
                    {isAwaitingPayment && countdown.text && (
                      <div className="rounded-[16px] bg-[#F4A900]/14 px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="text-[12px] font-medium text-ink/70">
                            48-hour hold remaining
                          </p>
                          <p className="font-mono text-[22px] font-semibold text-ink">
                            {countdown.text}
                          </p>
                        </div>
                        <Link href={`/pay/${booking.reference}`} className="btn-primary">
                          Pay ₹{((booking.advanceAmountPaise || 0) / 100).toLocaleString('en-IN')}
                        </Link>
                      </div>
                    )}

                    {isExpiredState && (
                      <div className="rounded-[16px] bg-[#C4153B]/8 px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
                        <p className="text-[14px] text-red font-medium">
                          This hold expired and the slot has been released.
                        </p>
                        <Link href="/book" className="btn-primary">
                          Request a new slot
                        </Link>
                      </div>
                    )}

                    {isConfirmedState && (
                      <div className="rounded-[16px] bg-accent-soft px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
                        <p className="text-[14px] text-areca font-medium">
                          Confirmed and locked for {booking.eventDate}.
                        </p>
                        <Link
                          href={`/status?reference=${booking.reference}&phone=${booking.applicantPhone}`}
                          className="btn-secondary px-0"
                        >
                          View receipt &amp; options
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
