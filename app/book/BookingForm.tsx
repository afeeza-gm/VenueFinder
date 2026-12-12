'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import {
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  Building,
  Users,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  FileCheck,
  AlertCircle,
  Copy,
  Check,
  MapPin,
  Sparkles,
  ShieldCheck,
  Shield,
  Star,
  CreditCard,
  Printer,
  Lock,
} from 'lucide-react';
import { TimeSlot, Hall, Facility, Booking } from '@/types';
import { submitBookingAction } from '@/app/actions/booking';
import { calculateBookingBreakdown } from '@/lib/pricing';
import { executeRazorpayPayment, RazorpayCancelledError } from '@/lib/razorpay-client';

interface BookingFormProps {
  venues: Array<Hall & { facilities: Facility[]; timeSlots: TimeSlot[] }>;
  initialVenueId: string;
  preselectedDate?: string;
  preselectedSlotId?: string;
}

export default function BookingForm({
  venues,
  initialVenueId,
  preselectedDate,
  preselectedSlotId,
}: BookingFormProps) {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [selectedVenueId, setSelectedVenueId] = useState(initialVenueId);
  const [locationFilter, setLocationFilter] = useState('ALL');

  const distinctLocations = Array.from(new Set(venues.map((v) => v.location)));

  const filteredVenues =
    locationFilter === 'ALL'
      ? venues
      : venues.filter((v) => v.location.toLowerCase().includes(locationFilter.toLowerCase()));

  const currentVenue = venues.find((v) => v.id === selectedVenueId) || venues[0];

  const [date, setDate] = useState(
    preselectedDate ||
      new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0]
  );
  const [slotId, setSlotId] = useState(
    preselectedSlotId || currentVenue?.timeSlots[0]?.id || ''
  );

  // Real-time Availability State
  const [availabilityData, setAvailabilityData] = useState<any>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  // Form Fields
  const [applicantName, setApplicantName] = useState('');
  const [applicantPhone, setApplicantPhone] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');
  const [organisation, setOrganisation] = useState('');
  const [eventType, setEventType] = useState('Wedding Reception');
  const [guestCount, setGuestCount] = useState<number>(150);
  const [notes, setNotes] = useState('');

  // UI state
  const [paymentStage, setPaymentStage] = useState<
    'idle' | 'submitting' | 'creating_order' | 'opening_checkout' | 'verifying'
  >('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [confirmedPayment, setConfirmedPayment] = useState<{
    paymentId: string;
    orderId: string;
    amountPaise: number;
    booking: Booking;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const isSubmitting = paymentStage !== 'idle';
  const isMockModeConfigured =
    !process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID === 'rzp_test_default_key';

  const selectedSlot = currentVenue?.timeSlots.find((s) => s.id === slotId);
  const currentBreakdown = calculateBookingBreakdown({
    basePricePaise: selectedSlot?.basePricePaise || 0,
    advancePercentage: currentVenue?.advancePercentage,
    cleaningDepositPaise: currentVenue?.cleaningDepositPaise,
    commissionPercentage: currentVenue?.commissionPercentage,
  });
  const advanceRupees = (currentBreakdown.advancePaise / 100).toLocaleString('en-IN');

  // Fetch real-time slot availability whenever venue or date changes
  useEffect(() => {
    let isCancelled = false;

    async function checkAvailability() {
      if (!date || !selectedVenueId) return;
      setCheckingAvailability(true);
      try {
        const res = await fetch(`/api/availability?date=${date}&venueId=${selectedVenueId}`);
        if (res.ok && !isCancelled) {
          const data = await res.json();
          setAvailabilityData(data);

          if (data.slots && data.slots.length > 0) {
            const currentSlotData = data.slots.find((s: any) => s.slot.id === slotId);
            if (!currentSlotData || !currentSlotData.isAvailable) {
              const firstAvailable = data.slots.find((s: any) => s.isAvailable);
              if (firstAvailable) {
                setSlotId(firstAvailable.slot.id);
              }
            }
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (!isCancelled) {
          setCheckingAvailability(false);
        }
      }
    }

    checkAvailability();

    return () => {
      isCancelled = true;
    };
  }, [date, selectedVenueId]);

  const handleVenueChange = (newVenueId: string) => {
    setSelectedVenueId(newVenueId);
    const v = venues.find((x) => x.id === newVenueId);
    if (v && v.timeSlots.length > 0) {
      setSlotId(v.timeSlots[0].id);
    }
  };

  const validateStep1 = () => {
    if (!date) {
      setErrorMessage('Please select a valid event date.');
      return false;
    }
    const today = new Date().toISOString().split('T')[0];
    if (date < today) {
      setErrorMessage('Event date cannot be in the past.');
      return false;
    }
    if (!slotId) {
      setErrorMessage('Please select a time slot.');
      return false;
    }

    if (availabilityData?.slots) {
      const slotInfo = availabilityData.slots.find((s: any) => s.slot.id === slotId);
      if (slotInfo && !slotInfo.isAvailable) {
        setErrorMessage(
          `The selected slot is currently ${slotInfo.statusReason || 'unavailable'} on ${date}. Please choose another slot or date.`
        );
        return false;
      }
    }

    setErrorMessage(null);
    return true;
  };

  const validateStep2 = () => {
    if (!applicantName.trim()) {
      setErrorMessage('Applicant full name is required.');
      return false;
    }
    if (!applicantPhone.trim() || applicantPhone.replace(/\D/g, '').length < 10) {
      setErrorMessage('Please provide a valid 10-digit contact phone number.');
      return false;
    }
    if (!applicantEmail.trim() || !applicantEmail.includes('@')) {
      setErrorMessage('Please provide a valid email address.');
      return false;
    }
    if (guestCount <= 0) {
      setErrorMessage('Expected guests must be greater than 0.');
      return false;
    }
    if (guestCount > currentVenue.capacity) {
      setErrorMessage(
        `Guest count cannot exceed ${currentVenue.name} capacity of ${currentVenue.capacity} guests.`
      );
      return false;
    }
    setErrorMessage(null);
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setStep(3);
    }
  };

  const handleBack = () => {
    setErrorMessage(null);
    // Reset pending draft booking if user goes back to edit venue/date/slot/details
    setCreatedBooking(null);
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handlePayAndConfirm = async (simulate = false) => {
    setErrorMessage(null);
    setPaymentStage('submitting');

    try {
      let booking = createdBooking;

      if (!booking) {
        const res = await submitBookingAction({
          hallId: currentVenue.id,
          slotId,
          eventDate: date,
          applicantName,
          applicantPhone,
          applicantEmail,
          organisation,
          eventType,
          guestCount,
          notes,
        });

        if (!res.success || !res.booking) {
          setErrorMessage(res.error || 'Failed to initialize reservation.');
          setPaymentStage('idle');
          return;
        }

        booking = res.booking;
        setCreatedBooking(booking);
      }

      const paymentResult = await executeRazorpayPayment({
        reference: booking.reference,
        bookingId: booking.id,
        venueName: currentVenue.name,
        applicantName,
        applicantEmail,
        applicantPhone,
        simulate,
        onStatusChange: (stage) => setPaymentStage(stage),
      });

      setConfirmedPayment({
        paymentId: paymentResult.paymentId,
        orderId: paymentResult.orderId,
        amountPaise: paymentResult.amountPaise,
        booking: paymentResult.booking || booking,
      });
      setStep(4);
    } catch (err: unknown) {
      if (err instanceof RazorpayCancelledError) {
        setErrorMessage(
          'Razorpay checkout was closed before payment completed. Your slot is not locked yet — click Pay to retry.'
        );
      } else {
        const message = err instanceof Error ? err.message : 'Payment could not be completed. Please try again.';
        setErrorMessage(message);
      }
    } finally {
      setPaymentStage('idle');
    }
  };

  const copyReference = () => {
    const refToCopy = confirmedPayment?.booking.reference || createdBooking?.reference;
    if (refToCopy) {
      navigator.clipboard.writeText(refToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Step 4: Payment Confirmed & Digital Receipt Screen
  if (step === 4 && confirmedPayment) {
    const confirmedRef = confirmedPayment.booking.reference;
    const paidRupees = (confirmedPayment.amountPaise / 100).toLocaleString('en-IN');

    return (
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-[#E8E1D6] p-8 sm:p-12 airbnb-sticky-shadow text-center space-y-6">
        <div className="w-16 h-16 bg-[#EEF0E8] text-[#4E523E] rounded-full flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="space-y-1">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#252522]">
            Payment Confirmed &amp; Reservation Locked!
          </h2>
          <p className="text-xs sm:text-sm text-[#89877F]">
            Your advance payment via Razorpay succeeded and your slot at {currentVenue?.name} is officially confirmed.
          </p>
        </div>

        <div className="bg-[#F8F6F1] rounded-2xl p-6 border border-[#E8E1D6] text-left space-y-4 print:border-none">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E1D6] pb-3">
            <div>
              <div className="text-[10px] uppercase font-bold tracking-wider text-[#89877F]">
                Official Advance Payment Receipt
              </div>
              <div className="text-xs text-[#3f3f3a] mt-0.5">
                {currentVenue?.name} &middot; {currentVenue?.location}
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#252522] bg-white hover:bg-[#F8F6F1] border border-[#D6CEC0] px-3 py-1.5 rounded-full transition-colors print:hidden"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>

          <div className="flex items-center justify-between bg-white px-4 py-3 rounded-xl border border-[#D6CEC0]">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#89877F] block">
                Booking Reference
              </span>
              <span className="text-lg font-mono font-bold text-[#B9684D] tracking-wider">
                {confirmedRef}
              </span>
            </div>
            <button
              type="button"
              onClick={copyReference}
              className="inline-flex items-center space-x-1 text-xs text-[#252522] hover:bg-[#F8F6F1] border border-[#D6CEC0] px-3 py-1.5 rounded-full transition-colors print:hidden"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#777B60]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#3f3f3a] pt-1">
            <div>
              <span className="text-[#89877F] block">Razorpay Payment ID</span>
              <span className="font-mono font-semibold text-[#252522]">{confirmedPayment.paymentId}</span>
            </div>
            <div>
              <span className="text-[#89877F] block">Advance Paid</span>
              <span className="font-bold text-[#4E523E] text-sm">&#8377;{paidRupees}</span>
            </div>
            <div>
              <span className="text-[#89877F] block">Event Date</span>
              <span className="font-semibold text-[#252522]">{date}</span>
            </div>
            <div>
              <span className="text-[#89877F] block">Selected Slot</span>
              <span className="font-semibold text-[#252522]">{selectedSlot?.label}</span>
            </div>
            <div>
              <span className="text-[#89877F] block">Applicant</span>
              <span className="font-semibold text-[#252522]">
                {applicantName} ({applicantPhone})
              </span>
            </div>
            <div>
              <span className="text-[#89877F] block">Status</span>
              <span className="inline-block font-bold text-[#4E523E]">CONFIRMED</span>
            </div>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap justify-center gap-3 print:hidden">
          <button
            type="button"
            onClick={() => router.push(`/status?reference=${confirmedRef}&phone=${applicantPhone}`)}
            className="bg-[#252522] hover:bg-[#1a1a18] text-white font-semibold text-xs px-6 py-3 rounded-full transition-all"
          >
            View Reservation Tracker
          </button>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="bg-white hover:bg-[#F8F6F1] border border-[#D6CEC0] text-[#252522] font-semibold text-xs px-6 py-3 rounded-full transition-all"
          >
            Explore More Venues
          </button>
        </div>
      </div>
    );
  }

  const paymentButtonLabel = (() => {
    switch (paymentStage) {
      case 'submitting':
        return 'Preparing Reservation...';
      case 'creating_order':
        return 'Creating Razorpay Order...';
      case 'opening_checkout':
        return 'Complete Payment in Razorpay...';
      case 'verifying':
        return 'Verifying Payment...';
      default:
        return `Pay ₹${advanceRupees} via Razorpay`;
    }
  })();

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      {/* 2-Column Split: Form (65%) vs Live Booking Card (35%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Main Form Container */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E8E1D6] p-6 sm:p-8 airbnb-card-shadow space-y-8">
          {/* Stepper Header */}
          <div className="flex items-center justify-between border-b border-[#E8E1D6] pb-5">
            <div className="flex items-center space-x-2">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                  step >= 1 ? 'bg-[#252522] text-white' : 'bg-[#F8F6F1] text-[#89877F]'
                }`}
              >
                1
              </span>
              <span className={`text-xs font-semibold ${step >= 1 ? 'text-[#252522]' : 'text-[#89877F]'}`}>
                Date & Slot
              </span>
            </div>

            <div className="h-0.5 w-8 bg-[#E8E1D6]" />

            <div className="flex items-center space-x-2">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                  step >= 2 ? 'bg-[#252522] text-white' : 'bg-[#F8F6F1] text-[#89877F]'
                }`}
              >
                2
              </span>
              <span className={`text-xs font-semibold ${step >= 2 ? 'text-[#252522]' : 'text-[#89877F]'}`}>
                Applicant Info
              </span>
            </div>

            <div className="h-0.5 w-8 bg-[#E8E1D6]" />

            <div className="flex items-center space-x-2">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                  step >= 3 ? 'bg-[#252522] text-white' : 'bg-[#F8F6F1] text-[#89877F]'
                }`}
              >
                3
              </span>
              <span className={`text-xs font-semibold ${step >= 3 ? 'text-[#252522]' : 'text-[#89877F]'}`}>
                Review
              </span>
            </div>
          </div>

          {errorMessage && (
            <div className="flex items-center space-x-2 bg-[#F4E9E3] border border-[#E3C8BC] text-[#B9684D] text-xs p-3.5 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Step 1: Venue, Date & Slot */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-[#252522]">
                  Select Venue, Date & Time Slot
                </h3>
                <p className="text-xs text-[#89877F] mt-0.5">
                  Pick your neighborhood hall and inspect real-time slot availability.
                </p>
              </div>

              <div className="space-y-4">
                {/* Locality & Venue Filter */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#252522] mb-1.5">
                      Locality
                    </label>
                    <select
                      value={locationFilter}
                      onChange={(e) => {
                        setLocationFilter(e.target.value);
                        const matched =
                          e.target.value === 'ALL'
                            ? venues
                            : venues.filter((v) => v.location.toLowerCase().includes(e.target.value.toLowerCase()));
                        if (matched.length > 0 && !matched.some((m) => m.id === selectedVenueId)) {
                          handleVenueChange(matched[0].id);
                        }
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC0] text-xs font-semibold focus:border-[#252522] bg-white cursor-pointer"
                    >
                      <option value="ALL">All Localities ({venues.length})</option>
                      {distinctLocations.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#252522] mb-1.5">
                      Community Venue
                    </label>
                    <select
                      value={selectedVenueId}
                      onChange={(e) => handleVenueChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D6CEC0] text-xs font-semibold focus:border-[#252522] bg-white cursor-pointer"
                    >
                      {filteredVenues.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} (Cap: {v.capacity})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Event Date Picker */}
                <div>
                  <label className="block text-xs font-semibold text-[#252522] mb-1.5">
                    Event Date <span className="text-[#B9684D]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={date}
                      min={new Date().toISOString().split('T')[0]}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D6CEC0] text-xs font-semibold focus:border-[#252522] bg-white"
                    />
                    <Calendar className="w-4 h-4 text-[#89877F] absolute left-3.5 top-3 pointer-events-none" />
                  </div>
                </div>

                {/* Slot Radio Buttons */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold text-[#252522]">
                      Available Time Slots on {date}
                    </label>
                    {checkingAvailability && (
                      <span className="text-[10px] text-[#B9684D] animate-pulse">
                        Checking slot records...
                      </span>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {currentVenue?.timeSlots.map((slot) => {
                      const isChecked = slotId === slot.id;
                      const slotAvailability = availabilityData?.slots?.find((s: any) => s.slot.id === slot.id);
                      const isAvailable = slotAvailability ? slotAvailability.isAvailable : true;
                      const reason = slotAvailability?.statusReason || 'Available';

                      return (
                        <label
                          key={slot.id}
                          className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
                            !isAvailable
                              ? 'border-[#E3C8BC] bg-[#F4E9E3]/45 opacity-75 cursor-not-allowed'
                              : isChecked
                              ? 'border-[#252522] bg-[#F8F6F1] ring-1 ring-[#252522] cursor-pointer'
                              : 'border-[#D6CEC0] hover:border-[#252522] bg-white cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center space-x-3">
                            <input
                              type="radio"
                              name="slot"
                              disabled={!isAvailable}
                              checked={isChecked}
                              onChange={() => {
                                if (isAvailable) setSlotId(slot.id);
                              }}
                              className="w-4 h-4 accent-[#B9684D] text-[#B9684D] focus:ring-[#B9684D]"
                            />
                            <div>
                              <div className="flex items-center space-x-2">
                                <span className="text-xs font-bold text-[#252522]">{slot.label}</span>
                                <span
                                  className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                    isAvailable
                                      ? 'bg-[#EEF0E8] text-[#4E523E]'
                                      : 'bg-[#F4E9E3] text-[#B9684D]'
                                  }`}
                                >
                                  {reason}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#89877F] flex items-center space-x-1 mt-0.5">
                                <Clock className="w-3 h-3" />
                                <span>{slot.startTime} to {slot.endTime}</span>
                              </div>
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-xs font-bold text-[#252522]">
                              &#8377;{(slot.basePricePaise / 100).toLocaleString('en-IN')}
                            </div>
                            <div className="text-[10px] text-[#89877F]">
                              &#8377;{(
                                calculateBookingBreakdown({
                                  basePricePaise: slot.basePricePaise,
                                  advancePercentage: currentVenue.advancePercentage,
                                  cleaningDepositPaise: currentVenue.cleaningDepositPaise,
                                  commissionPercentage: currentVenue.commissionPercentage,
                                }).advancePaise / 100
                              ).toLocaleString('en-IN')}{' '}
                              advance
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Applicant Information */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-[#252522]">Applicant & Event Information</h3>
                <p className="text-xs text-[#89877F] mt-0.5">
                  Official contact details for approval notification and booking confirmation.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#252522] mb-1.5">
                    Full Name <span className="text-[#B9684D]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="e.g. Ramesh Kumar"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D6CEC0] text-xs font-medium focus:border-[#252522] bg-white"
                    />
                    <User className="w-4 h-4 text-[#89877F] absolute left-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#252522] mb-1.5">
                    Phone Number (10 Digits) <span className="text-[#B9684D]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={applicantPhone}
                      onChange={(e) => setApplicantPhone(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D6CEC0] text-xs font-medium focus:border-[#252522] bg-white"
                    />
                    <Phone className="w-4 h-4 text-[#89877F] absolute left-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#252522] mb-1.5">
                    Email Address <span className="text-[#B9684D]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      placeholder="e.g. applicant@example.com"
                      value={applicantEmail}
                      onChange={(e) => setApplicantEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D6CEC0] text-xs font-medium focus:border-[#252522] bg-white"
                    />
                    <Mail className="w-4 h-4 text-[#89877F] absolute left-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#252522] mb-1.5">
                    Organisation / Society (Optional)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="e.g. RWA Residents Association"
                      value={organisation}
                      onChange={(e) => setOrganisation(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D6CEC0] text-xs font-medium focus:border-[#252522] bg-white"
                    />
                    <Building className="w-4 h-4 text-[#89877F] absolute left-3 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#252522] mb-1.5">
                    Event Type <span className="text-[#B9684D]">*</span>
                  </label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D6CEC0] text-xs font-medium focus:border-[#252522] bg-white cursor-pointer"
                  >
                    <option value="Wedding Reception">Wedding Reception</option>
                    <option value="Birthday Celebration">Birthday Celebration</option>
                    <option value="Cultural Programme">Cultural Programme</option>
                    <option value="Conference / Seminar">Conference / Seminar</option>
                    <option value="Social Gathering">Social Gathering</option>
                    <option value="Other">Other Event</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#252522] mb-1.5">
                    Expected Guests (Max {currentVenue?.capacity}) <span className="text-[#B9684D]">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={10}
                      max={currentVenue?.capacity}
                      value={guestCount}
                      onChange={(e) => setGuestCount(parseInt(e.target.value, 10) || 0)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D6CEC0] text-xs font-medium focus:border-[#252522] bg-white"
                    />
                    <Users className="w-4 h-4 text-[#89877F] absolute left-3 top-3" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#252522] mb-1.5">
                  Special Notes or Setup Requests (Optional)
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Mandap decoration arrival time, generator backup needs, catering team..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#D6CEC0] text-xs font-medium focus:border-[#252522] bg-white"
                />
              </div>
            </div>
          )}

          {/* Step 3: Review Booking Request */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-[#252522]">Review &amp; Pay Advance</h3>
                <p className="text-xs text-[#89877F] mt-0.5">
                  Verify your booking details and pay the {currentBreakdown.advancePercentage}% advance via Razorpay to lock your slot.
                </p>
              </div>

              <div className="bg-[#F8F6F1] rounded-2xl p-5 border border-[#E8E1D6] space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[#89877F] block">Venue</span>
                    <span className="font-semibold text-[#252522]">{currentVenue?.name}</span>
                  </div>
                  <div>
                    <span className="text-[#89877F] block">Event Date</span>
                    <span className="font-semibold text-[#252522]">{date}</span>
                  </div>
                  <div>
                    <span className="text-[#89877F] block">Selected Slot</span>
                    <span className="font-semibold text-[#252522]">{selectedSlot?.label}</span>
                  </div>
                  <div>
                    <span className="text-[#89877F] block">Expected Attendance</span>
                    <span className="font-semibold text-[#252522]">{guestCount} Guests</span>
                  </div>
                  <div>
                    <span className="text-[#89877F] block">Applicant</span>
                    <span className="font-semibold text-[#252522]">{applicantName} ({applicantPhone})</span>
                  </div>
                  <div>
                    <span className="text-[#89877F] block">Email</span>
                    <span className="font-semibold text-[#252522]">{applicantEmail}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E8E1D6] flex justify-between items-center">
                  <div>
                    <span className="text-[#89877F] block text-[11px]">Base Slot Tariff</span>
                    <span className="text-base font-bold text-[#252522]">
                      &#8377;{((selectedSlot?.basePricePaise || 0) / 100).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[#89877F] block text-[11px]">
                      {currentBreakdown.advancePercentage}% Advance Due Now
                    </span>
                    <span className="text-base font-bold text-[#B9684D]">
                      &#8377;{advanceRupees}
                    </span>
                  </div>
                </div>
              </div>

              {createdBooking && (
                <div className="bg-[#F8F6F1] px-4 py-3 rounded-xl border border-[#D6CEC0] flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[#89877F] block text-[10px] uppercase font-bold">
                      Pending Reference Ready for Payment
                    </span>
                    <span className="font-mono font-bold text-[#B9684D]">
                      {createdBooking.reference}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push(`/pay/${createdBooking.reference}`)}
                    className="text-xs font-semibold text-[#252522] underline hover:text-[#B9684D]"
                  >
                    Open Dedicated Payment Page
                  </button>
                </div>
              )}

              <div className="bg-[#F4E9E3]/70 p-4 rounded-xl border border-[#E3C8BC] text-xs text-[#3f3f3a] space-y-1">
                <div className="font-bold flex items-center space-x-1.5 text-[#B9684D]">
                  <Lock className="w-4 h-4" />
                  <span>Instant Razorpay Checkout</span>
                </div>
                <p>
                  Pay the {currentBreakdown.advancePercentage}% advance (&#8377;{advanceRupees}) online via Razorpay now to lock your confirmed reservation immediately. Protected by 256-bit encryption and HMAC-SHA256 verification.
                </p>
              </div>
            </div>
          )}

          {/* Stepper Navigation Buttons */}
          <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-[#E8E1D6]">
            {step > 1 ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleBack}
                className="inline-flex items-center space-x-1.5 text-xs font-semibold px-4 py-2.5 rounded-full border border-[#D6CEC0] hover:border-[#252522] text-[#252522] transition-colors disabled:opacity-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center space-x-1.5 text-xs font-semibold px-6 py-2.5 rounded-full bg-[#B9684D] hover:bg-[#A1573F] active:scale-95 text-white transition-all shadow-xs"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {isMockModeConfigured && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handlePayAndConfirm(true)}
                    className="text-xs text-[#89877F] hover:text-[#252522] border border-[#D6CEC0] hover:bg-[#F8F6F1] py-2.5 px-4 rounded-full transition-colors disabled:opacity-50"
                  >
                    Simulate Test Payment
                  </button>
                )}
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handlePayAndConfirm(false)}
                  className="inline-flex items-center space-x-2 text-xs font-semibold px-7 py-3 rounded-full bg-[#B9684D] hover:bg-[#A1573F] active:scale-95 text-white transition-all shadow-xs disabled:opacity-50"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>{paymentButtonLabel}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Rail: Reservation Summary Card */}
        <div className="lg:col-span-5">
          <div className="sticky top-28 bg-white rounded-3xl border border-[#D6CEC0] p-6 airbnb-sticky-shadow space-y-4">
            {/* Venue Brief Header */}
            <div className="flex items-center space-x-3.5 pb-4 border-b border-[#E8E1D6]">
              <img
                src={
                  currentVenue.imageUrl
                    ? (currentVenue.imageUrl.startsWith('http') || currentVenue.imageUrl.startsWith('/')
                        ? currentVenue.imageUrl
                        : `/${currentVenue.imageUrl}`)
                    : 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=300&auto=format&fit=crop'
                }
                alt={currentVenue.name}
                className="w-20 h-16 rounded-xl object-cover"
              />
              <div className="space-y-0.5">
                <span className="text-[10px] uppercase font-bold text-[#B9684D]">Reserved Hall</span>
                <h4 className="text-xs font-bold text-[#252522] line-clamp-1">{currentVenue.name}</h4>
                <div className="flex items-center space-x-1 text-[11px] text-[#89877F]">
                  <MapPin className="w-3 h-3 text-[#B9684D]" />
                  <span>{currentVenue.location}</span>
                </div>
              </div>
            </div>

            {/* Price Details */}
            <div className="space-y-2 text-xs">
              <h5 className="font-bold text-[#252522]">Reservation Details</h5>
              <div className="flex justify-between text-[#89877F]">
                <span>Selected Date</span>
                <span className="font-medium text-[#252522]">{date}</span>
              </div>
              <div className="flex justify-between text-[#89877F]">
                <span>Selected Slot</span>
                <span className="font-medium text-[#252522]">{selectedSlot?.label || 'Not chosen'}</span>
              </div>
              <div className="flex justify-between text-[#89877F]">
                <span>Capacity</span>
                <span className="font-medium text-[#252522]">Up to {currentVenue.capacity}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E8E1D6] space-y-2 text-xs">
              <h5 className="font-bold text-[#252522]">Pricing Breakdown</h5>
              {(() => {
                const breakdown = calculateBookingBreakdown({
                  basePricePaise: selectedSlot?.basePricePaise || 0,
                  advancePercentage: currentVenue.advancePercentage,
                  cleaningDepositPaise: currentVenue.cleaningDepositPaise,
                  commissionPercentage: currentVenue.commissionPercentage,
                });
                return (
                  <>
                    <div className="flex justify-between text-[#89877F]">
                      <span>Slot Base Tariff</span>
                      <span>&#8377;{(breakdown.baseTariffPaise / 100).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-[#89877F]">
                      <span>{breakdown.advancePercentage}% Advance Due Now</span>
                      <span className="font-semibold text-[#B9684D]">
                        &#8377;{(breakdown.advancePaise / 100).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#89877F]">
                      <span>Refundable Cleaning Deposit</span>
                      <span>&#8377;{(breakdown.cleaningDepositPaise / 100).toLocaleString('en-IN')}</span>
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="p-3 bg-[#F8F6F1] border border-[#E8E1D6] rounded-xl text-[11px] text-[#89877F] space-y-1">
              <div className="font-semibold text-[#252522] flex items-center space-x-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#777B60]" />
                <span>Instant Slot Lock via Razorpay</span>
              </div>
              <p>Complete the advance payment online via Razorpay to lock your slot immediately with a digital receipt.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
