'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import {
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  Printer,
  Calendar,
  Clock,
  User,
  ArrowRight,
  MapPin,
  Lock,
} from 'lucide-react';
import { Booking } from '@/types';
import { executeRazorpayPayment, RazorpayCancelledError } from '@/lib/razorpay-client';

interface PaymentViewProps {
  booking: Booking;
  venueName?: string;
  venueLocation?: string;
}

export default function PaymentView({
  booking,
  venueName = 'Community Hall',
  venueLocation,
}: PaymentViewProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState<any>(null);
  const isMockModeConfigured =
    !process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID === 'rzp_test_default_key';

  const amountRupees = (booking.advanceAmountPaise / 100).toLocaleString('en-IN');
  const cleaningDepositPaise = booking.hall?.cleaningDepositPaise ?? 500000;
  const advancePercentage = booking.hall?.advancePercentage ?? 25;
  const isHoldExpired = Boolean(
    booking.status === 'APPROVED_AWAITING_PAYMENT' &&
      booking.holdExpiresAt &&
      new Date(booking.holdExpiresAt).getTime() < Date.now()
  );
  const isPayable =
    booking.status === 'PENDING' ||
    (booking.status === 'APPROVED_AWAITING_PAYMENT' && !isHoldExpired);

  const initiatePayment = async (simulate = false) => {
    setLoading(true);
    setError(null);

    try {
      const result = await executeRazorpayPayment({
        reference: booking.reference,
        bookingId: booking.id,
        venueName,
        applicantName: booking.applicantName,
        applicantEmail: booking.applicantEmail,
        applicantPhone: booking.applicantPhone,
        simulate,
      });

      setPaymentSuccess(true);
      setPaymentDetails({
        paymentId: result.paymentId,
        orderId: result.orderId,
        method: result.method,
        amount: amountRupees,
      });
    } catch (err: unknown) {
      if (err instanceof RazorpayCancelledError) {
        setError('Razorpay checkout was closed before payment completed. Click Pay to retry.');
      } else {
        const message = err instanceof Error ? err.message : 'Payment initiation failed.';
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  // Payment Confirmation & Receipt Card
  if (paymentSuccess) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-[#E5E5EA] p-8 sm:p-12  space-y-8 my-8">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-[#E7F0ED] text-[#0E5341] rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#1D1D1F]">
            Payment Confirmed & Verified!
          </h2>
          <p className="text-xs sm:text-sm text-[#6E6E73]">
            Your hall booking is locked. An official digital receipt has been generated.
          </p>
        </div>

        {/* Printable Digital Receipt */}
        <div className="bg-[#F5F5F7] rounded-2xl p-6 border border-[#E5E5EA] space-y-4 print:border-none print:p-0">
          <div className="flex justify-between items-center border-b border-[#E5E5EA] pb-4">
            <div className="flex items-center space-x-3">
              <img
                src="/logo.webp"
                alt="Venuo logo"
                className="w-9 h-9 rounded-xl object-contain bg-white border border-[#E5E5EA] p-0.5"
              />
              <div>
                <div className="font-bold text-[#1D1D1F] text-sm">Official Advance Receipt</div>
                <div className="text-xs text-[#6E6E73]">
                  {venueName} {venueLocation && `(${venueLocation})`}
                </div>
              </div>
            </div>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#1D1D1F] bg-white hover:bg-[#F5F5F7] border border-[#D2D2D7] px-3 py-1.5 rounded-full print:hidden transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-[#6E6E73] block">Booking Reference:</span>
              <span className="font-mono font-bold text-[#0E5341]">{booking.reference}</span>
            </div>
            <div>
              <span className="text-[#6E6E73] block">Payment ID:</span>
              <span className="font-mono text-[#1D1D1F]">{paymentDetails?.paymentId}</span>
            </div>
            <div>
              <span className="text-[#6E6E73] block">Event Date:</span>
              <span className="font-semibold text-[#1D1D1F]">{booking.eventDate}</span>
            </div>
            <div>
              <span className="text-[#6E6E73] block">Time Slot:</span>
              <span className="font-semibold text-[#1D1D1F]">{booking.slot?.label || booking.slotId}</span>
            </div>
            <div>
              <span className="text-[#6E6E73] block">Applicant:</span>
              <span className="font-semibold text-[#1D1D1F]">{booking.applicantName}</span>
            </div>
            <div>
              <span className="text-[#6E6E73] block">Advance Paid:</span>
              <span className="text-sm font-bold text-[#0E5341]">&#8377;{amountRupees}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 pt-2 print:hidden">
          <button
            onClick={() => router.push(`/status?reference=${booking.reference}&phone=${booking.applicantPhone}`)}
            className="inline-flex items-center space-x-2 bg-[#1D1D1F] hover:bg-[#1a1a18] text-white font-semibold text-xs px-6 py-3 rounded-full transition-colors"
          >
            <span>View Reservation Tracker</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => router.push('/')}
            className="bg-white hover:bg-[#F5F5F7] border border-[#D2D2D7] text-[#1D1D1F] font-semibold text-xs px-6 py-3 rounded-full transition-colors"
          >
            Return to Homepage
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto bg-white rounded-3xl border border-[#E5E5EA] p-6 sm:p-10  space-y-8 my-8">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />

      <div>
        <span className="text-[10px] uppercase font-bold tracking-wider text-[#0E5341]">
          Secure Payment
        </span>
        <h2 className="text-2xl font-bold text-[#1D1D1F] mt-1">
          Pay Advance Reservation Fee
        </h2>
        <p className="text-xs text-[#6E6E73] mt-0.5">
          Complete the advance to seal your booking. Protected by 256-bit encryption.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-[#F5F5F7] border border-[#D2D2D7] text-[#0E5341] text-xs rounded-2xl flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Bill Breakdown Card */}
      <div className="bg-[#F5F5F7] rounded-2xl p-6 border border-[#E5E5EA] space-y-3.5 text-xs">
        <div className="flex justify-between items-center">
          <span className="text-[#6E6E73]">Booking Reference</span>
          <span className="font-mono font-bold text-[#1D1D1F]">{booking.reference}</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-[#6E6E73]">Event Date & Slot</span>
          <span className="font-medium text-[#1D1D1F]">
            {booking.eventDate} &middot; {booking.slot?.label || booking.slotId}
          </span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-[#6E6E73]">Applicant</span>
          <span className="font-medium text-[#1D1D1F]">{booking.applicantName}</span>
        </div>

        <div className="border-t border-[#E5E5EA] pt-3 flex justify-between items-center">
          <span className="text-[#6E6E73]">Full Slot Tariff</span>
          <span className="font-semibold text-[#1D1D1F]">
            &#8377;{(booking.totalAmountPaise / 100).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-[#6E6E73]">Refundable Cleaning Deposit (at venue)</span>
          <span className="font-medium text-[#1D1D1F]">
            &#8377;{(cleaningDepositPaise / 100).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="flex justify-between items-center text-sm font-bold border-t border-[#E5E5EA] pt-3">
          <span className="text-[#1D1D1F]">Advance Due Now ({advancePercentage}%)</span>
          <span className="text-xl font-bold text-[#0E5341]">&#8377;{amountRupees}</span>
        </div>
      </div>

      <div className="space-y-3">
        {isPayable ? (
          <>
            {/* Real Razorpay Checkout */}
            <button
              type="button"
              disabled={loading}
              onClick={() => initiatePayment(false)}
              className="w-full flex items-center justify-center space-x-2 bg-[#0E5341] hover:bg-[#0A4032] active:scale-95 text-white font-semibold text-sm py-3.5 px-6 rounded-full transition-colors shadow-xs disabled:opacity-50"
            >
              <CreditCard className="w-4 h-4" />
              <span>{loading ? 'Opening Gateway...' : `Pay ₹${amountRupees} via Razorpay`}</span>
            </button>

            {/* Academic / Test Simulator Option (only in mock test mode) */}
            {isMockModeConfigured && (
              <button
                type="button"
                disabled={loading}
                onClick={() => initiatePayment(true)}
                className="w-full text-center text-xs text-[#6E6E73] hover:text-[#1D1D1F] border border-[#D2D2D7] hover:bg-[#F5F5F7] py-2.5 px-4 rounded-full transition-colors"
              >
                Simulate Test Payment (Demo Mode)
              </button>
            )}
          </>
        ) : (
          <div className="p-4 rounded-2xl bg-[#F4A900]/12 border border-[#F4A900]/40 text-xs text-[#1D1D1F] space-y-2 text-center">
            <div className="font-bold">
              {isHoldExpired
                ? 'Payment hold window has expired.'
                : `Payment not available (Status: ${booking.status.replace(/_/g, ' ')})`}
            </div>
            <p className="text-[11px] text-[#1D1D1F]">
              {booking.status === 'PENDING'
                ? 'This booking is awaiting administrator approval before payment opens.'
                : 'Check your live reservation status for details or submit a new booking request.'}
            </p>
            <button
              type="button"
              onClick={() =>
                router.push(`/status?reference=${booking.reference}&phone=${booking.applicantPhone}`)
              }
              className="inline-flex items-center space-x-1.5 bg-[#1D1D1F] hover:bg-[#1a1a18] text-white font-semibold text-xs px-5 py-2.5 rounded-full transition-colors"
            >
              <span>View Reservation Status</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center space-x-2 text-[11px] text-[#6E6E73] justify-center">
        <Lock className="w-3.5 h-3.5 text-[#0E5341]" />
        <span>End-to-end encrypted. Razorpay HMAC-SHA256 signature verification enabled.</span>
      </div>
    </div>
  );
}
