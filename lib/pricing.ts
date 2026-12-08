/**
 * Shared exact integer-paise financial calculations for VenueFinder.
 * Uses basis points (1% = 100 bps, 100% = 10000 bps) to avoid IEEE-754 floating-point drift.
 */

export const DEFAULT_ADVANCE_PERCENTAGE = 25;
export const DEFAULT_CLEANING_DEPOSIT_PAISE = 500000; // ₹5,000
export const DEFAULT_COMMISSION_PERCENTAGE = 10;

export function clampPercentage(value: unknown, fallback: number): number {
  const num = typeof value === 'string' ? parseFloat(value) : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(100, Math.max(0, Math.round(num * 100) / 100));
}

export function normalizePaise(value: unknown, fallback: number): number {
  const num = typeof value === 'string' ? parseFloat(value) : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.round(num));
}

export function rupeesToPaise(rupees: unknown, fallbackPaise = 0): number {
  const num = typeof rupees === 'string' ? parseFloat(rupees) : Number(rupees);
  if (!Number.isFinite(num)) return fallbackPaise;
  return Math.max(0, Math.round(num * 100));
}

/**
 * Computes an exact integer paise percentage using basis points.
 * Guarantee: 0 <= result <= max(0, Math.round(amountPaise))
 */
export function calculatePercentagePaise(amountPaise: number, percentage: number): number {
  const safeAmount = Math.max(0, Math.round(amountPaise));
  const safePct = clampPercentage(percentage, 0);
  const bps = Math.round(safePct * 100);
  return Math.round((safeAmount * bps) / 10000);
}

export interface BookingFinancialBreakdown {
  baseTariffPaise: number;
  advancePercentage: number;
  advancePaise: number;
  cleaningDepositPaise: number;
  totalWithDepositPaise: number;
  commissionPercentage: number;
  commissionPaise: number;
  vendorNetPaise: number;
  remainingTariffPaise: number;
}

export function calculateBookingBreakdown(params: {
  basePricePaise: number;
  advancePercentage?: number | null;
  cleaningDepositPaise?: number | null;
  commissionPercentage?: number | null;
  paidPaise?: number | null;
}): BookingFinancialBreakdown {
  const baseTariffPaise = normalizePaise(params.basePricePaise, 0);
  const advancePercentage = clampPercentage(params.advancePercentage, DEFAULT_ADVANCE_PERCENTAGE);
  const cleaningDepositPaise = normalizePaise(params.cleaningDepositPaise, DEFAULT_CLEANING_DEPOSIT_PAISE);
  const commissionPercentage = clampPercentage(params.commissionPercentage, DEFAULT_COMMISSION_PERCENTAGE);

  const advancePaise = calculatePercentagePaise(baseTariffPaise, advancePercentage);
  const totalWithDepositPaise = baseTariffPaise + cleaningDepositPaise;
  const commissionPaise = calculatePercentagePaise(baseTariffPaise, commissionPercentage);
  const vendorNetPaise = baseTariffPaise - commissionPaise;
  const paid = normalizePaise(params.paidPaise, 0);
  const remainingTariffPaise = Math.max(0, baseTariffPaise - paid);

  return {
    baseTariffPaise,
    advancePercentage,
    advancePaise,
    cleaningDepositPaise,
    totalWithDepositPaise,
    commissionPercentage,
    commissionPaise,
    vendorNetPaise,
    remainingTariffPaise,
  };
}

export function calculateCancellationRefund(params: {
  advancePaidPaise: number;
  daysUntilEvent: number;
  fullRefundDays?: number;
  partialRefundDays?: number;
}): {
  refundPercentage: number;
  eligibleRefundPaise: number;
  policyNote: string;
} {
  const fullDays = Math.max(1, Math.round(params.fullRefundDays ?? 7));
  const partialDays = Math.max(1, Math.min(fullDays, Math.round(params.partialRefundDays ?? 3)));
  const advancePaid = normalizePaise(params.advancePaidPaise, 0);

  let refundPercentage = 0;
  let policyNote = `Cancelled under ${partialDays} days prior to event; advance non-refundable.`;

  if (params.daysUntilEvent >= fullDays) {
    refundPercentage = 100;
    policyNote = `Cancelled ${fullDays}+ days in advance: 100% advance refund eligible.`;
  } else if (params.daysUntilEvent >= partialDays) {
    refundPercentage = 50;
    policyNote = `Cancelled ${partialDays}–${fullDays} days in advance: 50% advance refund eligible.`;
  }

  return {
    refundPercentage,
    eligibleRefundPaise: calculatePercentagePaise(advancePaid, refundPercentage),
    policyNote,
  };
}
