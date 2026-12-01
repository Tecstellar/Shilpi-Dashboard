import React, { useState, useMemo, useEffect } from 'react';
import { fetchBookings, fetchFounderMetrics } from '@/lib/api';
import {
  CreditCard,
  IndianRupee,
  Calendar,
  Filter,
  Search,
  Download,
  CheckCircle2,
  ExternalLink,
  Crown,
  Sparkles,
  ArrowUpDown,
  Building2,
  Eye,
  X,
} from 'lucide-react';

export interface PaymentHistoryRecord {
  id: string;
  paymentId: string;
  subscriberName: string;
  ownerName: string;
  phone: string;
  city: string;
  planTier: 'Pro Annual' | 'Pro Monthly' | 'Pro Quarterly';
  amount: string;
  numericAmount: number;
  method: 'UPI (PhonePe)' | 'UPI (GPay)' | 'Razorpay / Cards' | 'Bank Transfer';
  reference: string;
  activatedDate: string;
  dateIso: string;
  daysAgo: number;
  status: 'Settled' | 'Paid' | 'Processing';
}

export const PaymentHistoryView: React.FC = () => {
  const [payments, setPayments] = useState<PaymentHistoryRecord[]>([]);
  const [dateFilter, setDateFilter] = useState<'All' | 'Today' | 'Yesterday'>('All');
  const [selectedTier, setSelectedTier] = useState<string>('All');
  const [selectedMethod, setSelectedMethod] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewShopModal, setViewShopModal] = useState<PaymentHistoryRecord | null>(null);
  const [exportNotice, setExportNotice] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchBookings().then((realBookings) => {
      const mapped: PaymentHistoryRecord[] = (realBookings || [])
        .filter((b) => (b.advanceINR || 0) > 0 || (b.totalAmountINR || 0) > 0)
        .map((b) => {
          const dateObj = new Date(b.createdAt || Date.now());
          const dateIso = b.createdAt ? b.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
          const todayIso = new Date().toISOString().slice(0, 10);
          const daysAgo = Math.max(0, Math.floor((new Date(todayIso).getTime() - new Date(dateIso).getTime()) / 86400000));
          const amt = b.advanceINR > 0 ? b.advanceINR : b.totalAmountINR;
          const modeLower = (b.paymentMode || '').toLowerCase();
          const method: PaymentHistoryRecord['method'] =
            modeLower === 'upi' ? 'UPI (GPay)' : modeLower === 'card' ? 'Razorpay / Cards' : 'Bank Transfer';
          return {
            id: b.id,
            paymentId: `PAY-${b.id.slice(0, 8).toUpperCase()}`,
            subscriberName: b.shopName || b.beauticianName || 'Shilpi Studio',
            ownerName: b.clientName || 'Client',
            phone: b.clientPhone || '—',
            city: b.shopCity || '—',
            planTier: b.advanceINR >= 2000 ? 'Pro Annual' : b.advanceINR >= 1000 ? 'Pro Quarterly' : 'Pro Monthly',
            amount: `₹${amt.toLocaleString('en-IN')}`,
            numericAmount: amt,
            method,
            reference: b.payments?.[0]?.transactionRef || `txn_${b.id.slice(0, 10)}`,
            activatedDate: dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
            dateIso,
            daysAgo,
            status: b.balanceDueINR === 0 ? 'Settled' : 'Paid',
          };
        });
      setPayments(mapped);
      setLoading(false);
    });
  }, []);

  // Filtered payments
  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (dateFilter === 'Today' && p.daysAgo !== 0) return false;
      if (dateFilter === 'Yesterday' && p.daysAgo !== 1) return false;

      if (selectedTier !== 'All' && p.planTier !== selectedTier) return false;
      if (selectedMethod !== 'All' && p.method !== selectedMethod) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesId = p.paymentId.toLowerCase().includes(q);
        const matchesShop = p.subscriberName.toLowerCase().includes(q);
        const matchesOwner = p.ownerName.toLowerCase().includes(q);
        const matchesPhone = p.phone.includes(q);
        const matchesRef = p.reference.toLowerCase().includes(q);
        if (!matchesId && !matchesShop && !matchesOwner && !matchesPhone && !matchesRef) {
          return false;
        }
      }

      return true;
    });
  }, [payments, dateFilter, selectedTier, selectedMethod, searchQuery]);

  // Four KPI Cards: Total Subscription Revenue, Settled Payments, Active Pro Salons, Average Transaction Value
  const kpis = useMemo(() => {
    const totalRevNumeric = payments.reduce((acc, p) => acc + p.numericAmount, 0);
    const totalRev = `₹${totalRevNumeric.toLocaleString('en-IN')}`;
    const settledPayments = payments.filter((p) => p.status === 'Settled').length;
    const activeProSalons = new Set(payments.map((p) => p.subscriberName)).size;
    const avgVal = Math.round(totalRevNumeric / (settledPayments || 1));
    const avgTransactionVal = `₹${avgVal.toLocaleString('en-IN')}`;

    return {
      totalRev,
      settledPayments,
      activeProSalons,
      avgTransactionVal,
    };
  }, [payments]);

  const handleExportCSV = () => {
    setExportNotice('Exporting Payment History ledger to CSV...');
    setTimeout(() => {
      const headers = 'Payment ID,Subscriber,Owner,Phone,City,Plan Tier,Amount,Method,Reference,Activated Date,Status\n';
      const rows = filteredPayments
        .map(
          (p) =>
            `"${p.paymentId}","${p.subscriberName}","${p.ownerName}","${p.phone}","${p.city}","${p.planTier}","${p.amount}","${p.method}","${p.reference}","${p.activatedDate}","${p.status}"`
        )
        .join('\n');
      const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Shilpi_Payment_History_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setExportNotice('Payment History export complete!');
      setTimeout(() => setExportNotice(''), 3000);
    }, 500);
  };

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* 1. Header & Filters */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#e8276b] animate-pulse" />
              <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
                Payment History
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25 text-[10px] font-extrabold uppercase tracking-wider">
                Subscription Settlements
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#71717a] mt-1">
              Gateway settlements, Pro tier activations, transaction reference IDs, and payment method breakdowns.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] via-[#e8276b] to-[#b80f4b] rounded-xl shadow-sm shadow-[#e8276b]/20 hover:opacity-95 transition-all self-start lg:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-white" />
            <span>Export Payments</span>
          </button>
        </div>

        {/* Filter Controls: Date Preset (All, Today, Yesterday), Tier-based, Method-based, Search */}
        <div className="pt-3 border-t border-black/[0.16] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {/* Presets: All, Today, Yesterday */}
            <div className="flex items-center gap-1 bg-[#faf8f9] p-1 rounded-xl border border-black/[0.16]">
              <span className="text-[11px] font-bold text-[#71717a] px-2 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-[#e8276b]" /> Presets:
              </span>
              <button
                type="button"
                onClick={() => setDateFilter('All')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  dateFilter === 'All'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setDateFilter('Today')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  dateFilter === 'Today'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setDateFilter('Yesterday')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  dateFilter === 'Yesterday'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                Yesterday
              </button>
            </div>

            {/* Tier-based filter */}
            <div className="flex items-center gap-1.5 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16]">
              <Crown className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="font-medium text-[#71717a]">Plan Tier:</span>
              <select
                aria-label="Filter by Plan Tier"
                value={selectedTier}
                onChange={(e) => setSelectedTier(e.target.value)}
                className="bg-transparent font-bold text-[#121214] outline-none cursor-pointer"
              >
                <option value="All">All Tiers</option>
                <option value="Pro Annual">Pro Annual (₹4,999)</option>
                <option value="Pro Quarterly">Pro Quarterly (₹1,499)</option>
                <option value="Pro Monthly">Pro Monthly (₹499)</option>
              </select>
            </div>

            {/* Method-based filter */}
            <div className="flex items-center gap-1.5 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16]">
              <CreditCard className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="font-medium text-[#71717a]">Method:</span>
              <select
                aria-label="Filter by Payment Method"
                value={selectedMethod}
                onChange={(e) => setSelectedMethod(e.target.value)}
                className="bg-transparent font-bold text-[#121214] outline-none cursor-pointer"
              >
                <option value="All">All Methods</option>
                <option value="UPI (PhonePe)">UPI (PhonePe)</option>
                <option value="UPI (GPay)">UPI (GPay)</option>
                <option value="Razorpay / Cards">Razorpay / Cards</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-56">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search beauty studio, payment ID, ref..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] focus:bg-white transition-all text-[#121214]"
            />
          </div>
        </div>

        {exportNotice && (
          <div className="p-2.5 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}
      </div>

      {/* 2. Four KPI Cards: Total Subscription Revenue, Settled Payments, Active Pro Salons, Average Transaction Value */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Subscription Revenue */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Total Subscription Revenue
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <IndianRupee className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.totalRev}</div>
          <div className="text-[11px] text-[#e8276b]/80 mt-1">Platform gross subscriptions</div>
        </div>

        {/* Settled Payments */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Settled Payments
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.settledPayments}</div>
          <div className="text-[11px] text-[#e8276b]/80 mt-1">Successful transactions</div>
        </div>

        {/* Active Pro Studios */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Active Pro Studios
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <Crown className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.activeProSalons}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Paying subscribers</div>
        </div>

        {/* Average Transaction Value */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#121214] uppercase tracking-wider">
              Average Transaction Value
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.avgTransactionVal}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Across renewals & upgrades</div>
        </div>
      </div>

      {/* 3. Table: Payment ID, Subscriber, Plan Tier, Amount, Method and Reference, Activated Date, Status, Action */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Subscription Settlement Ledger
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {filteredPayments.length} transactions
            </span>
          </div>
          <span className="text-xs text-[#71717a]">
            Audited financial receipts with payment gateway traces
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#71717a] border-b border-black/[0.16]">
              <tr>
                <th className="px-4 py-3 font-bold">Payment ID</th>
                <th className="px-4 py-3 font-bold">Subscriber</th>
                <th className="px-4 py-3 font-bold text-center">Plan Tier</th>
                <th className="px-4 py-3 font-bold">Amount</th>
                <th className="px-4 py-3 font-bold">Method and Reference</th>
                <th className="px-4 py-3 font-bold">Activated Date</th>
                <th className="px-4 py-3 font-bold text-center">Status</th>
                <th className="px-4 py-3 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {filteredPayments.map((item) => (
                <tr key={item.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                  {/* Payment ID */}
                  <td className="px-4 py-3.5">
                    <span className="font-mono font-bold text-[#121214] bg-[#faf8f9] px-2 py-1 rounded border border-black/[0.16]">
                      {item.paymentId}
                    </span>
                  </td>

                  {/* Subscriber */}
                  <td className="px-4 py-3.5">
                    <div className="font-bold text-[#121214]">{item.subscriberName}</div>
                    <div className="text-[11px] text-[#71717a]">
                      {item.ownerName} · {item.city} ({item.phone})
                    </div>
                  </td>

                  {/* Plan Tier */}
                  <td className="px-4 py-3.5 text-center">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/30">
                      {item.planTier}
                    </span>
                  </td>

                  {/* Amount */}
                  <td className="px-4 py-3.5 font-black text-sm text-[#121214]">
                    {item.amount}
                  </td>

                  {/* Method and Reference */}
                  <td className="px-4 py-3.5">
                    <div className="font-bold text-[#121214]">{item.method}</div>
                    <div className="text-[11px] text-[#71717a] font-mono">
                      Ref: {item.reference}
                    </div>
                  </td>

                  {/* Activated Date */}
                  <td className="px-4 py-3.5 font-bold text-[#121214]">
                    {item.activatedDate}
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3.5 text-center">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25">
                      {item.status}
                    </span>
                  </td>

                  {/* Action: View Shop Button */}
                  <td className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setViewShopModal(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#121214] bg-white border border-black/[0.18] rounded-xl hover:border-[#e8276b]/40 hover:bg-[#faf8f9] transition-all shadow-sm"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#e8276b]" />
                      <span>View Shop</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Shop Quick Drawer / Modal */}
      {viewShopModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-black/[0.16] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.16]">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#e8276b]" />
                <h3 className="text-base font-black text-[#121214]">
                  {viewShopModal.subscriberName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewShopModal(null)}
                className="p-1 rounded-lg text-[#71717a] hover:text-[#121214]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-black/[0.16]">
                <span className="text-[#71717a]">Owner:</span>
                <span className="font-bold text-[#121214]">{viewShopModal.ownerName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-black/[0.16]">
                <span className="text-[#71717a]">Phone:</span>
                <span className="font-mono font-bold text-[#121214]">{viewShopModal.phone}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-black/[0.16]">
                <span className="text-[#71717a]">Location:</span>
                <span className="font-bold text-[#121214]">{viewShopModal.city}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-black/[0.16]">
                <span className="text-[#71717a]">Subscribed Tier:</span>
                <span className="font-bold text-[#e8276b]">{viewShopModal.planTier}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-black/[0.16]">
                <span className="text-[#71717a]">Payment Reference:</span>
                <span className="font-mono text-[#121214]">{viewShopModal.reference}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-black/[0.16]">
                <span className="text-[#71717a]">Activation Date:</span>
                <span className="font-bold text-[#121214]">{viewShopModal.activatedDate}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-black/[0.16] flex items-center justify-end">
              <button
                type="button"
                onClick={() => setViewShopModal(null)}
                className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] to-[#e8276b] rounded-xl shadow-md"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentHistoryView;
