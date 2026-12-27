'use client';

import { useState } from 'react';
import {
  CreditCard,
  RotateCcw,
  Download,
  CheckCircle2,
  AlertTriangle,
  History,
  Clock,
  ShieldCheck,
  Search,
  Edit3,
  DollarSign,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { Payment, AuditLog, PaymentStatus, Refund } from '@/types';
import { issueRefundAction, updatePaymentAction } from '@/app/actions/admin';

interface PaymentsViewProps {
  initialPayments: Payment[];
  initialAuditLogs: AuditLog[];
  initialRefunds?: Refund[];
}

export default function PaymentsView({
  initialPayments,
  initialAuditLogs,
  initialRefunds = [],
}: PaymentsViewProps) {
  const [payments, setPayments] = useState<Payment[]>(initialPayments);
  const [refunds, setRefunds] = useState<Refund[]>(initialRefunds);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(initialAuditLogs);
  const [activeTab, setActiveTab] = useState<'PAYMENTS' | 'AUDIT'>('PAYMENTS');

  // Refund Modal state
  const [refundTarget, setRefundTarget] = useState<Payment | null>(null);
  const [refundAmountPaise, setRefundAmountPaise] = useState<number>(0);
  const [refundReason, setRefundReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Edit Payment Modal state
  const [editTarget, setEditTarget] = useState<Payment | null>(null);
  const [editAmountRupees, setEditAmountRupees] = useState<string>('');
  const [editStatus, setEditStatus] = useState<PaymentStatus>('PAID');
  const [editMethod, setEditMethod] = useState<string>('CASH');
  const [editReason, setEditReason] = useState<string>('');
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Real-time KPI Calculations (exact integer-paise accounting: Net = Gross Paid - Processed Refunds)
  const paidOrRefundedPayments = payments.filter((p) => p.status === 'PAID' || p.status === 'REFUNDED');
  const totalPaidPaise = paidOrRefundedPayments.reduce((sum, p) => sum + p.amountPaise, 0);

  const refundsByPaymentId = new Map<string, number>();
  for (const r of refunds) {
    if (r.status === 'PROCESSED' && r.paymentId) {
      refundsByPaymentId.set(r.paymentId, (refundsByPaymentId.get(r.paymentId) || 0) + r.amountPaise);
    }
  }
  const totalRefundedPaise = paidOrRefundedPayments.reduce((sum, p) => {
    const recordedRefund = refundsByPaymentId.get(p.id);
    if (recordedRefund !== undefined) {
      return sum + Math.min(p.amountPaise, recordedRefund);
    }
    return sum + (p.status === 'REFUNDED' ? p.amountPaise : 0);
  }, 0);

  const netRevenuePaise = Math.max(0, totalPaidPaise - totalRefundedPaise);
  const completedCount = paidOrRefundedPayments.length;

  const openRefundModal = (payment: Payment) => {
    setRefundTarget(payment);
    setRefundAmountPaise(payment.amountPaise);
    setRefundReason('Applicant cancellation requested within refund window');
    setError(null);
  };

  const handleIssueRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;

    if (refundAmountPaise <= 0 || refundAmountPaise > refundTarget.amountPaise) {
      setError(`Refund amount must be between ₹1 and ₹${(refundTarget.amountPaise / 100).toLocaleString('en-IN')}`);
      return;
    }

    setLoading(true);
    setError(null);

    const res = await issueRefundAction(refundTarget.id, refundAmountPaise, refundReason);
    setLoading(false);

    if (res.success && res.refund) {
      alert(`Refund of ₹${(refundAmountPaise / 100).toLocaleString('en-IN')} successfully processed!`);
      setPayments((prev) =>
        prev.map((p) => (p.id === refundTarget.id ? { ...p, status: 'REFUNDED' } : p))
      );
      setRefunds((prev) => [res.refund!, ...prev]);
      setAuditLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          adminId: 'current',
          adminName: 'Admin',
          entityType: 'Refund',
          entityId: res.refund?.id || refundTarget.id,
          action: 'REFUND',
          newValue: { paymentId: refundTarget.id, amountPaise: refundAmountPaise, reason: refundReason },
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setRefundTarget(null);
    } else {
      setError(res.error || 'Failed to issue refund.');
    }
  };

  const openEditModal = (payment: Payment) => {
    setEditTarget(payment);
    setEditAmountRupees(String(payment.amountPaise / 100));
    setEditStatus(payment.status);
    setEditMethod(payment.method || 'CASH');
    setEditReason('');
    setEditError(null);
  };

  const handleUpdatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;

    const numRupees = parseFloat(editAmountRupees);
    if (isNaN(numRupees) || numRupees < 0) {
      setEditError('Please enter a valid positive payment amount.');
      return;
    }

    setEditLoading(true);
    setEditError(null);

    const updatedPaise = Math.round(numRupees * 100);
    const res = await updatePaymentAction(editTarget.id, {
      amountPaise: updatedPaise,
      status: editStatus,
      method: editMethod,
      reason: editReason.trim() || undefined,
    });
    setEditLoading(false);

    if (res.success && res.payment) {
      setPayments((prev) =>
        prev.map((p) => (p.id === editTarget.id ? { ...p, ...res.payment } : p))
      );
      if (res.refund) {
        setRefunds((prev) => [res.refund!, ...prev]);
      }
      setAuditLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          adminId: 'current',
          adminName: 'Admin',
          entityType: 'Payment',
          entityId: editTarget.id,
          action: 'UPDATE_PAYMENT',
          newValue: { amountPaise: updatedPaise, status: editStatus, method: editMethod },
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      alert(`Payment ${editTarget.id} successfully updated to ₹${numRupees.toLocaleString('en-IN')} (${editStatus})`);
      setEditTarget(null);
    } else {
      setEditError(res.error || 'Failed to update payment.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1D1D1F] tracking-tight">
            Payments, Refunds & Audit Trail
          </h1>
          <p className="text-xs text-[#6E6E73] mt-0.5">
            Verified Razorpay and offline transactions, real-time payment corrections, refund management, and audit log.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <a
            href="/api/export/bookings"
            download
            className="inline-flex items-center space-x-1.5 bg-white hover:bg-[#F5F5F7] text-[#1D1D1F] text-xs font-semibold px-4 py-2 rounded-xl border border-[#D2D2D7] transition-colors shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Export Transactions CSV</span>
          </a>
        </div>
      </div>

      {/* Realtime Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E5E5EA] p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6E6E73] uppercase">Total Payments Collected</div>
          <div className="text-3xl font-extrabold text-[#0E5341] mt-2">
            ₹{(totalPaidPaise / 100).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-[#6E6E73] mt-1">Verified gross transactions</div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E5EA] p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6E6E73] uppercase">Refunds Processed</div>
          <div className="text-3xl font-extrabold text-[#0E5341] mt-2">
            ₹{(totalRefundedPaise / 100).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-[#6E6E73] mt-1">Returned to applicants</div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E5EA] p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6E6E73] uppercase">Net Revenue Retained</div>
          <div className="text-3xl font-extrabold text-[#1D1D1F] mt-2">
            ₹{(netRevenuePaise / 100).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-[#6E6E73] mt-1">Total revenue minus refunds</div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E5EA] p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6E6E73] uppercase">Completed Payments</div>
          <div className="text-3xl font-extrabold text-[#0E5341] mt-2">{completedCount}</div>
          <div className="text-[11px] text-[#6E6E73] mt-1">{payments.length} total transaction records</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-2 border-b border-[#E5E5EA] pb-2 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('PAYMENTS')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'PAYMENTS'
              ? 'bg-[#1D1D1F] text-white'
              : 'text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-[#F5F5F7]'
          }`}
        >
          Payment Transactions ({payments.length})
        </button>
        <button
          onClick={() => setActiveTab('AUDIT')}
          className={`px-4 py-2 rounded-xl transition-colors ${
            activeTab === 'AUDIT'
              ? 'bg-[#1D1D1F] text-white'
              : 'text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-[#F5F5F7]'
          }`}
        >
          Audit Logs ({auditLogs.length})
        </button>
      </div>

      {activeTab === 'PAYMENTS' ? (
        <div className="bg-white rounded-3xl border border-[#E5E5EA] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F5F7] border-b border-[#E5E5EA] text-[#6E6E73] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Transaction ID</th>
                  <th className="py-3 px-4">Booking Ref / ID</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#6E6E73]">
                      No payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F5F5F7]/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-[#1D1D1F]">
                        {p.razorpayPaymentId || p.id}
                      </td>
                      <td className="py-3 px-4 font-mono text-[#6E6E73] font-semibold">{p.bookingReference || p.bookingId}</td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-[#1D1D1F]">{p.method || 'GATEWAY'}</span>
                      </td>
                      <td className="py-3 px-4 font-extrabold text-[#1D1D1F]">
                        ₹{(p.amountPaise / 100).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            p.status === 'PAID'
                              ? 'bg-[#E7F0ED] text-[#0E5341] border-[#B9D1C9]'
                              : p.status === 'REFUNDED'
                              ? 'bg-[#F5F5F7] text-[#0E5341] border-[#D2D2D7]'
                              : p.status === 'FAILED'
                              ? 'bg-[#C4153B]/15 text-[#C4153B] border-[#C4153B]/40'
                              : 'bg-[#F5F5F7] text-[#1D1D1F] border-[#D2D2D7]'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#6E6E73]">
                        {p.paidAt
                          ? new Date(p.paidAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'N/A'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => openEditModal(p)}
                            className="inline-flex items-center space-x-1 text-[11px] font-semibold text-[#1D1D1F] hover:text-[#1D1D1F] bg-[#F5F5F7] hover:bg-neutral-200 px-2.5 py-1 rounded-lg transition-colors border border-[#D2D2D7]"
                            title="Edit Payment Details"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>

                          {p.status === 'PAID' && (
                            <button
                              onClick={() => openRefundModal(p)}
                              className="inline-flex items-center space-x-1 text-[11px] font-semibold text-[#C4153B] hover:text-[#C4153B] bg-[#C4153B]/10 hover:bg-[#C4153B]/15 px-2.5 py-1 rounded-lg transition-colors border border-[#C4153B]/30"
                              title="Process Refund"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Refund</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Audit Logs Tab */
        <div className="bg-white rounded-3xl border border-[#E5E5EA] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F5F7] border-b border-[#E5E5EA] text-[#6E6E73] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F5F5F7]/70 transition-colors">
                    <td className="py-3 px-4 text-[#6E6E73] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#1D1D1F]">
                      {log.adminName || 'System'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="bg-[#F5F5F7] text-[#1D1D1F] px-2 py-0.5 rounded text-[11px] font-medium">
                        {log.entityType} ({log.entityId})
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-[#1D1D1F]">{log.action}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#6E6E73] max-w-xs truncate">
                      {JSON.stringify(log.newValue || log.oldValue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Payment Modal */}
      {editTarget && (
        <div className="fixed inset-0 bg-[#1D1D1F]/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleUpdatePayment}
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center space-x-2 text-[#1D1D1F]">
              <CreditCard className="w-5 h-5 text-[#0E5341]" />
              <h3 className="text-base font-bold">Edit Payment Record</h3>
            </div>

            <p className="text-[#6E6E73]">
              Update payment amount, payment method, or transaction status for{' '}
              <strong className="font-mono">{editTarget.razorpayPaymentId || editTarget.id}</strong>.
            </p>

            {editError && (
              <div className="p-3 bg-[#C4153B]/10 border border-[#C4153B]/30 text-[#C4153B] rounded-xl">
                {editError}
              </div>
            )}

            <div>
              <label className="block font-semibold text-[#1D1D1F] mb-1">
                Booking Reference
              </label>
              <input
                type="text"
                disabled
                value={editTarget.bookingReference || editTarget.bookingId}
                className="w-full p-2.5 rounded-xl border border-[#E5E5EA] bg-[#F5F5F7] font-mono text-[#1D1D1F]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#1D1D1F] mb-1">
                Payment Amount in INR <span className="text-[#C4153B]">*</span>
              </label>
              <input
                type="number"
                step="any"
                min={0}
                required
                value={editAmountRupees}
                onChange={(e) => setEditAmountRupees(e.target.value)}
                placeholder="Enter exact payment amount (e.g. 8750)"
                className="w-full p-2.5 rounded-xl border border-[#D2D2D7] font-bold text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#0E5341] bg-white"
              />
              <span className="text-[10px] text-[#6E6E73] mt-0.5 block">
                Any valid positive value in Rupees. Changes reflect immediately in revenue totals.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#1D1D1F] mb-1">
                  Payment Method
                </label>
                <select
                  value={editMethod}
                  onChange={(e) => setEditMethod(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[#D2D2D7] font-semibold focus:outline-none focus:ring-2 focus:ring-[#0E5341] bg-white"
                >
                  <option value="CASH">Cash</option>
                  <option value="OFFLINE_UPI">UPI Transfer</option>
                  <option value="RAZORPAY">Razorpay</option>
                  <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                  <option value="CHEQUE">Cheque / Demand Draft</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#1D1D1F] mb-1">
                  Payment Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as PaymentStatus)}
                  className="w-full p-2.5 rounded-xl border border-[#D2D2D7] font-semibold focus:outline-none focus:ring-2 focus:ring-[#0E5341] bg-white"
                >
                  <option value="PAID">PAID</option>
                  <option value="REFUNDED">REFUNDED</option>
                  <option value="FAILED">FAILED</option>
                  <option value="CREATED">CREATED</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#1D1D1F] mb-1">
                Reason / Administrative Note
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Corrected cash receipt discrepancy, verified with bank register."
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[#D2D2D7] focus:outline-none focus:ring-2 focus:ring-[#0E5341]"
              />
            </div>

            <div className="p-2.5 bg-[#F4A900]/12 border border-[#F4A900]/40 rounded-xl text-[11px] text-[#1D1D1F]">
              <strong>Mathematical Verification:</strong> Setting this payment to <strong>PAID</strong> locks the verified payment and marks the booking as confirmed.
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="bg-[#F5F5F7] hover:bg-neutral-200 text-[#1D1D1F] font-semibold px-4 py-2 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editLoading}
                className="bg-[#0E5341] hover:bg-[#0A4032] text-white font-semibold px-5 py-2 rounded-xl disabled:opacity-50"
              >
                {editLoading ? 'Saving...' : 'Save Payment Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Refund Modal (FR-23) */}
      {refundTarget && (
        <div className="fixed inset-0 bg-[#1D1D1F]/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleIssueRefund}
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center space-x-2 text-[#C4153B]">
              <RotateCcw className="w-5 h-5" />
              <h3 className="text-base font-bold text-[#1D1D1F]">Process Refund</h3>
            </div>

            <p className="text-[#6E6E73]">
              Initiate a full or partial refund for transaction{' '}
              <strong className="font-mono">{refundTarget.razorpayPaymentId || refundTarget.id}</strong>.
            </p>

            {error && (
              <div className="p-3 bg-[#C4153B]/10 border border-[#C4153B]/30 text-[#C4153B] rounded-xl">
                {error}
              </div>
            )}

            <div>
              <label className="block font-semibold text-[#1D1D1F] mb-1">
                Refund Amount in INR (Max: ₹{(refundTarget.amountPaise / 100).toLocaleString('en-IN')})
              </label>
              <input
                type="number"
                step="any"
                min={0.01}
                max={refundTarget.amountPaise / 100}
                value={refundAmountPaise / 100}
                onChange={(e) =>
                  setRefundAmountPaise(Math.round(parseFloat(e.target.value || '0') * 100))
                }
                className="w-full p-2.5 rounded-xl border border-[#D2D2D7] font-bold text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#C4153B]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#1D1D1F] mb-1">
                Refund Reason / Administrative Note <span className="text-[#C4153B]">*</span>
              </label>
              <textarea
                required
                rows={2}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[#D2D2D7] focus:outline-none focus:ring-2 focus:ring-[#C4153B]"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="bg-[#F5F5F7] hover:bg-neutral-200 text-[#1D1D1F] font-semibold px-4 py-2 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="bg-[#C4153B] hover:bg-[#A31031] text-white font-semibold px-5 py-2 rounded-xl disabled:opacity-50"
              >
                {loading ? 'Processing...' : 'Confirm & Process Refund'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
