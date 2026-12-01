import React, { useState, useEffect, useMemo } from 'react';
import {
  ShoppingBag,
  Banknote,
  Smartphone,
  AlertCircle,
  Scissors,
  IndianRupee,
  Calendar,
  Download,
  ArrowUpRight,
  Filter,
  CheckCircle2,
  TrendingUp,
  RefreshCw,
  X,
  ExternalLink,
  Phone,
  MapPin,
  User,
} from 'lucide-react';
import { fetchBookings, fetchFounderMetrics, BackendBookingRecord, BackendFounderMetrics } from '@/lib/api';

type OrderFilterMode = 'all' | 'cash' | 'upi' | 'due';

interface DailyOrderRow {
  date: string;
  formattedDate: string;
  totalOrders: number;
  cashOrders: number;
  cashAmount: string;
  upiOnlineOrders: number;
  upiOnlineAmount: string;
  dueOrders: number;
  dueAmount: string;
  servicesUsed: number;
  revenue: string;
  revenueRaw: number;
}

export default function DailyOrderMetricsView() {
  const [dateRange, setDateRange] = useState('Last 14 Days');
  const [windowDays, setWindowDays] = useState<number>(14);
  const [drilldown, setDrilldown] = useState<{
    row: DailyOrderRow;
    mode: OrderFilterMode;
    title: string;
  } | null>(null);
  const [realBookings, setRealBookings] = useState<BackendBookingRecord[]>([]);
  const [realMetrics, setRealMetrics] = useState<BackendFounderMetrics | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchBookings(), fetchFounderMetrics()]).then(([bks, mtr]) => {
      if (bks) setRealBookings(bks);
      if (mtr) setRealMetrics(mtr);
      setLoading(false);
    });
  }, []);

  const scopedBookings = useMemo(() => {
    if (dateRange === 'All Time') return realBookings;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - (windowDays - 1));
    const cutoffIso = cutoff.toISOString().slice(0, 10);
    return realBookings.filter((b) => {
      const iso = (b.createdAt || '').slice(0, 10);
      return !iso || iso >= cutoffIso;
    });
  }, [realBookings, dateRange, windowDays]);

  // Compute live aggregates from scoped PostgreSQL bookings
  const liveTotals = useMemo(() => {
    const totalOrders = scopedBookings.length;
    const cash = scopedBookings.filter((b) => (b.paymentMode || '').toLowerCase() === 'cash');
    const upi = scopedBookings.filter((b) => (b.paymentMode || '').toLowerCase() === 'upi');
    const due = scopedBookings.filter((b) => (b.balanceDueINR || 0) > 0);

    const cashAmountRaw = cash.reduce((acc, b) => acc + (b.advanceINR || 0), 0);
    const upiAmountRaw = upi.reduce((acc, b) => acc + (b.advanceINR || 0), 0);
    const dueAmountRaw = due.reduce((acc, b) => acc + (b.balanceDueINR || 0), 0);
    const totalRev = scopedBookings.reduce((acc, b) => acc + (b.totalAmountINR || 0), 0);
    const servicesUsed = scopedBookings.reduce((acc, b) => acc + (b.servicesUsed || 1), 0);

    const railTotal = cashAmountRaw + upiAmountRaw + dueAmountRaw;
    const upiPct = railTotal > 0 ? Math.round((upiAmountRaw / railTotal) * 100) : 0;
    const cashPct = railTotal > 0 ? Math.round((cashAmountRaw / railTotal) * 100) : 0;
    const duePct = railTotal > 0 ? Math.max(0, 100 - upiPct - cashPct) : 0;

    return {
      totalOrders,
      cashOrders: cash.length,
      cashAmount: `₹${cashAmountRaw.toLocaleString('en-IN')}`,
      upiOnlineOrders: upi.length,
      upiOnlineAmount: `₹${upiAmountRaw.toLocaleString('en-IN')}`,
      dueOrders: due.length,
      dueAmount: `₹${dueAmountRaw.toLocaleString('en-IN')}`,
      servicesUsed,
      revenue: `₹${totalRev.toLocaleString('en-IN')}`,
      upiPct,
      cashPct,
      duePct,
    };
  }, [scopedBookings]);

  const displayDailyData = useMemo(() => {
    if (!scopedBookings.length) return [];
    // Group real bookings by date (YYYY-MM-DD)
    const groups: { [dateStr: string]: { date: string; formattedDate: string; bookings: BackendBookingRecord[] } } = {};
    scopedBookings.forEach((b) => {
      const d = b.createdAt ? b.createdAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
      if (!groups[d]) {
        const dateObj = new Date(b.createdAt || Date.now());
        const formattedDate = dateObj.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        groups[d] = { date: d, formattedDate, bookings: [] };
      }
      groups[d].bookings.push(b);
    });

    return Object.values(groups)
      .map((g) => {
        const totalOrders = g.bookings.length;
        const cash = g.bookings.filter((b) => b.paymentMode.toLowerCase() === 'cash');
        const upi = g.bookings.filter((b) => b.paymentMode.toLowerCase() === 'upi');
        const due = g.bookings.filter((b) => b.balanceDueINR > 0);
        const cashAmount = cash.reduce((acc, b) => acc + b.advanceINR, 0);
        const upiAmount = upi.reduce((acc, b) => acc + b.advanceINR, 0);
        const dueAmount = due.reduce((acc, b) => acc + b.balanceDueINR, 0);
        const servicesUsed = g.bookings.reduce((acc, b) => acc + (b.servicesUsed || 1), 0);
        const revenueRaw = g.bookings.reduce((acc, b) => acc + b.totalAmountINR, 0);

        return {
          date: g.date,
          formattedDate: g.formattedDate,
          totalOrders,
          cashOrders: cash.length,
          cashAmount: `₹${cashAmount.toLocaleString('en-IN')}`,
          upiOnlineOrders: upi.length,
          upiOnlineAmount: `₹${upiAmount.toLocaleString('en-IN')}`,
          dueOrders: due.length,
          dueAmount: `₹${dueAmount.toLocaleString('en-IN')}`,
          servicesUsed,
          revenue: `₹${revenueRaw.toLocaleString('en-IN')}`,
          revenueRaw,
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [scopedBookings]);

  const handleExportCSV = () => {
    const headers = ['Date,Total Orders,Cash Orders,Cash Amount,UPI/Online Orders,UPI Amount,Due Orders,Due Amount,Services Used,Total Revenue'];
    const rows = displayDailyData.map(
      (r) =>
        `"${r.formattedDate}",${r.totalOrders},${r.cashOrders},"${r.cashAmount}",${r.upiOnlineOrders},"${r.upiOnlineAmount}",${r.dueOrders},"${r.dueAmount}",${r.servicesUsed},"${r.revenue}"`
    );
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shilpi-daily-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-black/[0.16]">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#121214] tracking-tight">Daily Order Metrics</h1>
          <p className="text-xs text-[#71717a] mt-0.5">
            Monitor transaction volumes, payment rails (Cash vs UPI/Online), outstanding customer dues, and gross beauty studio billings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={dateRange}
            onChange={(e) => {
              const v = e.target.value;
              setDateRange(v);
              if (v === 'Last 7 Days') setWindowDays(7);
              else if (v === 'Last 14 Days') setWindowDays(14);
              else if (v === 'Last 30 Days') setWindowDays(30);
              else if (v === 'Last 90 Days') setWindowDays(90);
            }}
            className="px-3 py-2 text-xs font-semibold text-[#121214] bg-white border border-black/[0.18] rounded-xl hover:border-[#e8276b]/40 focus:outline-none transition-colors"
          >
            <option>Last 7 Days</option>
            <option>Last 14 Days</option>
            <option>Last 30 Days</option>
            <option>Last 90 Days</option>
            <option>All Time</option>
          </select>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#121214] bg-white border border-black/[0.18] rounded-xl hover:border-[#e8276b]/40 hover:bg-[#faf8f9] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#e8276b]" />
            <span>Export Table</span>
          </button>
        </div>
      </div>

      {/* Exactly the 6 Top KPI Cards on ONE LINE */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3">
        {/* 1. Total Orders */}
        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:border-[#e8276b]/40 transition-all flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider truncate">Total Orders</span>
              <div className="w-6 h-6 rounded-lg bg-black/[0.04] text-[#121214] flex items-center justify-center shrink-0">
                <ShoppingBag className="w-3 h-3" />
              </div>
            </div>
            <div className="text-lg lg:text-xl font-black text-[#121214] tracking-tight truncate">
              {loading ? '...' : liveTotals.totalOrders.toLocaleString()}
            </div>
          </div>
          <div className="mt-2 pt-1.5 border-t border-black/[0.16] flex items-center gap-1 text-[10px]">
            <span className="font-bold text-[#e8276b] flex items-center">
              <ArrowUpRight className="w-2.5 h-2.5 mr-0.5" /> Live RDS
            </span>
            <span className="text-[#71717a] truncate">Real Bookings</span>
          </div>
        </div>

        {/* 2. Collected by Cash Orders */}
        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:border-[#e8276b]/25 transition-all flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider truncate">Cash Orders</span>
              <div className="w-6 h-6 rounded-lg bg-[#ffeef4] text-[#e8276b] flex items-center justify-center shrink-0">
                <Banknote className="w-3 h-3" />
              </div>
            </div>
            <div className="text-lg lg:text-xl font-black text-[#e8276b] tracking-tight truncate">
              {loading ? '...' : liveTotals.cashOrders.toLocaleString()}
            </div>
          </div>
          <div className="mt-2 pt-1.5 border-t border-black/[0.16] flex items-center justify-between text-[10px]">
            <span className="text-[#71717a]">{liveTotals.cashAmount}</span>
            <span className="font-bold text-[#e8276b]">
              {liveTotals.totalOrders > 0 ? ((liveTotals.cashOrders / liveTotals.totalOrders) * 100).toFixed(0) + '%' : '0%'}
            </span>
          </div>
        </div>

        {/* 3. Collected by UPI or Online Payment Orders */}
        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:border-[#e8276b]/40 transition-all flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider truncate">UPI / Online</span>
              <div className="w-6 h-6 rounded-lg bg-[#e8276b]/10 text-[#e8276b] flex items-center justify-center shrink-0">
                <Smartphone className="w-3 h-3" />
              </div>
            </div>
            <div className="text-lg lg:text-xl font-black text-[#e8276b] tracking-tight truncate">
              {loading ? '...' : liveTotals.upiOnlineOrders.toLocaleString()}
            </div>
          </div>
          <div className="mt-2 pt-1.5 border-t border-black/[0.16] flex items-center justify-between text-[10px]">
            <span className="text-[#71717a]">{liveTotals.upiOnlineAmount}</span>
            <span className="font-bold text-[#e8276b]">
              {liveTotals.totalOrders > 0 ? ((liveTotals.upiOnlineOrders / liveTotals.totalOrders) * 100).toFixed(0) + '%' : '0%'}
            </span>
          </div>
        </div>

        {/* 4. Due Orders */}
        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:border-black/[0.12] transition-all flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider truncate">Due Orders</span>
              <div className="w-6 h-6 rounded-lg bg-black/[0.04] text-[#121214] flex items-center justify-center shrink-0">
                <AlertCircle className="w-3 h-3" />
              </div>
            </div>
            <div className="text-lg lg:text-xl font-black text-[#121214] tracking-tight truncate">
              {loading ? '...' : liveTotals.dueOrders.toLocaleString()}
            </div>
          </div>
          <div className="mt-2 pt-1.5 border-t border-black/[0.16] flex items-center justify-between text-[10px]">
            <span className="text-[#71717a]">{liveTotals.dueAmount}</span>
            <span className="font-bold text-[#121214]">
              {liveTotals.totalOrders > 0 ? ((liveTotals.dueOrders / liveTotals.totalOrders) * 100).toFixed(0) + '%' : '0%'}
            </span>
          </div>
        </div>

        {/* 5. Services Used */}
        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:border-black/[0.18] transition-all flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider truncate">Services Used</span>
              <div className="w-6 h-6 rounded-lg bg-black/[0.04] text-[#121214] flex items-center justify-center shrink-0">
                <Scissors className="w-3 h-3" />
              </div>
            </div>
            <div className="text-lg lg:text-xl font-black text-[#121214] tracking-tight truncate">
              {loading ? '...' : liveTotals.servicesUsed.toLocaleString()}
            </div>
          </div>
          <div className="mt-2 pt-1.5 border-t border-black/[0.16] flex items-center justify-between text-[10px]">
            <span className="text-[#71717a]">Avg / bill</span>
            <span className="font-bold text-[#121214]">
              {liveTotals.totalOrders > 0 ? (liveTotals.servicesUsed / liveTotals.totalOrders).toFixed(1) : '1.0'}
            </span>
          </div>
        </div>

        {/* 6. Total Revenue */}
        <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:border-[#121214]/40 transition-all flex flex-col justify-between min-w-0 bg-gradient-to-br from-white to-[#faf8f9]">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-[#71717a] uppercase tracking-wider truncate">Total Revenue</span>
              <div className="w-6 h-6 rounded-lg bg-[#121214] text-white flex items-center justify-center shrink-0">
                <IndianRupee className="w-3 h-3" />
              </div>
            </div>
            <div className="text-lg lg:text-xl font-black text-[#121214] tracking-tight truncate">
              {loading ? '...' : liveTotals.revenue}
            </div>
          </div>
          <div className="mt-2 pt-1.5 border-t border-black/[0.16] flex items-center gap-1 text-[10px]">
            <span className="font-bold text-[#e8276b] flex items-center">
              <ArrowUpRight className="w-2.5 h-2.5 mr-0.5" /> 100%
            </span>
            <span className="text-[#71717a] truncate">Live GMV</span>
          </div>
        </div>
      </div>

      {/* Payment Rail Summary Banner */}
      <div className="p-4 rounded-2xl bg-white border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#ff4f76] to-[#e8276b] text-white flex items-center justify-center font-bold shrink-0 shadow-sm shadow-[#e8276b]/20">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-black text-[#121214]">Payment Rails Adoption Breakdown</div>
            <div className="text-[11px] text-[#71717a]">
              UPI & Online accounts for <strong className="text-[#e8276b]">{liveTotals.upiOnlineAmount} ({liveTotals.upiPct}%)</strong>, Cash settlements at <strong className="text-[#e8276b]">{liveTotals.cashAmount} ({liveTotals.cashPct}%)</strong>, and Pending Dues at <strong className="text-[#121214]">{liveTotals.dueAmount} ({liveTotals.duePct}%)</strong>.
            </div>
          </div>
        </div>

        {/* Visual Progress Proportion */}
        <div className="w-full md:w-72 shrink-0 space-y-1">
          <div className="flex justify-between text-[10px] font-bold">
            <span className="text-[#e8276b]">UPI ({liveTotals.upiPct}%)</span>
            <span className="text-[#e8276b]">Cash ({liveTotals.cashPct}%)</span>
            <span className="text-[#121214]">Due ({liveTotals.duePct}%)</span>
          </div>
          <div className="h-2.5 w-full bg-black/[0.04] rounded-full overflow-hidden flex">
            <div className="h-full bg-[#e8276b]" style={{ width: `${liveTotals.upiPct}%` }} title={`UPI: ${liveTotals.upiPct}%`} />
            <div className="h-full bg-[#e8276b]" style={{ width: `${liveTotals.cashPct}%` }} title={`Cash: ${liveTotals.cashPct}%`} />
            <div className="h-full bg-[#71717a]" style={{ width: `${liveTotals.duePct}%` }} title={`Due: ${liveTotals.duePct}%`} />
          </div>
        </div>
      </div>

      {/* Table Section as requested: Date, Total Orders, Cash, UPI or Online, Due, Services Used, Revenue */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-5 border-b border-black/[0.16] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-[#121214]">Daily Order & Payment Ledger</h3>
            <p className="text-xs text-[#71717a] mt-0.5">
              Click any number below to inspect which studio/user carried the order and full order details.
            </p>
          </div>
          <div className="text-xs font-bold text-[#71717a] bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16]">
            Showing {displayDailyData.length} Daily Records {realBookings.length > 0 && '(Live RDS)'}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#faf8f9] border-b border-black/[0.16] text-[#71717a] font-bold text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6">Date</th>
                <th className="py-3.5 px-4 text-center">Total Orders</th>
                <th className="py-3.5 px-4 text-center">Cash Orders</th>
                <th className="py-3.5 px-4 text-center">UPI or Online</th>
                <th className="py-3.5 px-4 text-center">Due Orders</th>
                <th className="py-3.5 px-4 text-center">Services Used</th>
                <th className="py-3.5 px-6 text-right">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {displayDailyData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-[#71717a]">
                    {loading ? 'Loading live orders from AWS RDS...' : 'No orders recorded yet.'}
                  </td>
                </tr>
              ) : (
                displayDailyData.map((row, idx) => (
                  <tr key={row.date} className="hover:bg-[#faf8f9]/70 transition-colors group">
                    {/* Date Column */}
                    <td className="py-4 px-6 font-semibold text-[#121214]">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-[#71717a]" />
                        <span>{row.formattedDate}</span>
                        {idx === 0 && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-[#e8276b]/10 text-[#e8276b] font-bold">
                            Latest
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Total Orders */}
                    <td className="py-4 px-4 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setDrilldown({ row, mode: 'all', title: `All Orders on ${row.formattedDate}` })
                        }
                        className="inline-flex items-center gap-1.5 font-black text-sm text-[#121214] bg-black/[0.04] hover:bg-[#121214] hover:text-white px-3 py-1 rounded-xl transition-all"
                        title="Click to inspect all orders and studios for this date"
                      >
                        <span>{row.totalOrders.toLocaleString()}</span>
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </button>
                    </td>

                    {/* Cash */}
                    <td className="py-4 px-4 text-center">
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setDrilldown({ row, mode: 'cash', title: `Cash Orders on ${row.formattedDate}` })
                          }
                          className="inline-flex items-center gap-1 font-bold text-[#e8276b] bg-[#ffeef4] hover:bg-[#ffe0ec] px-2.5 py-0.5 rounded-lg border border-[#e8276b]/25 transition-all"
                          title="Click to inspect Cash orders for this date"
                        >
                          <span>{row.cashOrders}</span>
                          <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                        </button>
                        <div className="text-[10px] text-[#71717a] mt-0.5">{row.cashAmount}</div>
                      </div>
                    </td>

                    {/* UPI or Online */}
                    <td className="py-4 px-4 text-center">
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setDrilldown({ row, mode: 'upi', title: `UPI / Online Orders on ${row.formattedDate}` })
                          }
                          className="inline-flex items-center gap-1 font-bold text-[#e8276b] bg-[#e8276b]/10 hover:bg-[#e8276b] hover:text-white px-2.5 py-0.5 rounded-lg border border-[#e8276b]/20 transition-all"
                          title="Click to inspect UPI / Online orders for this date"
                        >
                          <span>{row.upiOnlineOrders.toLocaleString()}</span>
                          <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                        </button>
                        <div className="text-[10px] text-[#71717a] mt-0.5">{row.upiOnlineAmount}</div>
                      </div>
                    </td>

                    {/* Due */}
                    <td className="py-4 px-4 text-center">
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setDrilldown({ row, mode: 'due', title: `Due Orders on ${row.formattedDate}` })
                          }
                          className="inline-flex items-center gap-1 font-bold text-[#121214] bg-black/[0.04] hover:bg-black/[0.08] px-2.5 py-0.5 rounded-lg border border-black/[0.12] transition-all"
                          title="Click to inspect orders with pending balance due"
                        >
                          <span>{row.dueOrders}</span>
                          <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                        </button>
                        <div className="text-[10px] text-[#71717a] mt-0.5">{row.dueAmount}</div>
                      </div>
                    </td>

                    {/* Services Used */}
                    <td className="py-4 px-4 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setDrilldown({ row, mode: 'all', title: `Orders & Services on ${row.formattedDate}` })
                        }
                        className="inline-flex items-center gap-1 font-bold text-[#121214] bg-black/[0.04] hover:bg-black/[0.08] px-2.5 py-1 rounded-xl border border-black/[0.18] transition-all"
                        title="Click to inspect orders and services delivered"
                      >
                        <span>{row.servicesUsed.toLocaleString()}</span>
                        <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                      </button>
                    </td>

                    {/* Revenue */}
                    <td className="py-4 px-6 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setDrilldown({ row, mode: 'all', title: `Revenue Orders on ${row.formattedDate}` })
                        }
                        className="font-black text-sm text-[#121214] hover:text-[#e8276b] transition-colors underline decoration-dotted underline-offset-4"
                        title="Click to inspect all orders contributing to this revenue"
                      >
                        {row.revenue}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer Summary */}
        <div className="p-4 bg-[#faf8f9] border-t border-black/[0.16] flex flex-col sm:flex-row sm:items-center justify-between text-xs text-[#71717a] gap-2">
          <div>
            Total Orders Logged:{' '}
            <strong className="text-[#121214]">{liveTotals.totalOrders.toLocaleString()} bills</strong> · Total Services Delivered:{' '}
            <strong className="text-[#121214]">{liveTotals.servicesUsed.toLocaleString()} services</strong>
          </div>
          <div>
            Gross Cumulative Volume: <strong className="text-[#121214]">{liveTotals.revenue}</strong>
          </div>
        </div>
      </div>

      {/* Order & Studio Drilldown Modal */}
      {drilldown && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl border border-black/[0.16] overflow-hidden">
            <div className="px-6 py-5 border-b border-black/[0.16] flex items-center justify-between bg-gradient-to-r from-[#faf8f9] to-white">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#e8276b]" />
                  <h2 className="text-lg font-black text-[#121214] tracking-tight">{drilldown.title}</h2>
                </div>
                <p className="text-xs text-[#71717a] mt-0.5">
                  Showing exact studio/user, client, and order breakdown from AWS RDS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrilldown(null)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#71717a] hover:text-[#121214] hover:bg-black/[0.05] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {(() => {
                const matchingOrders = realBookings.filter((b) => {
                  const bDate = (b.createdAt || '').slice(0, 10);
                  if (bDate !== drilldown.row.date) return false;
                  if (drilldown.mode === 'cash') return (b.paymentMode || '').toLowerCase() === 'cash';
                  if (drilldown.mode === 'upi') return (b.paymentMode || '').toLowerCase() === 'upi';
                  if (drilldown.mode === 'due') return (b.balanceDueINR || 0) > 0;
                  return true;
                });

                if (matchingOrders.length === 0) {
                  return (
                    <div className="py-16 text-center text-xs text-[#71717a]">
                      No orders matching this filter on {drilldown.row.formattedDate}.
                    </div>
                  );
                }

                return (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-[#faf8f9] border-b border-black/[0.16] text-[#71717a] font-bold text-[11px] uppercase tracking-wider z-10">
                      <tr>
                        <th className="py-3 px-6">Studio / User</th>
                        <th className="py-3 px-4">Client</th>
                        <th className="py-3 px-4">Order & Services</th>
                        <th className="py-3 px-4">Payment Mode</th>
                        <th className="py-3 px-6 text-right">Amount / Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.12]">
                      {matchingOrders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                          <td className="py-3.5 px-6">
                            <div className="font-bold text-[#121214]">{ord.shopName || 'Studio'}</div>
                            <div className="text-[11px] text-[#71717a] flex items-center gap-1 mt-0.5">
                              <User className="w-3 h-3 text-[#e8276b]" />
                              <span>{ord.beauticianName || 'Owner'}</span>
                              {ord.shopCity && (
                                <>
                                  <span>·</span>
                                  <MapPin className="w-3 h-3" />
                                  <span>{ord.shopCity}</span>
                                </>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#121214]">{ord.clientName}</div>
                            <div className="text-[11px] text-[#71717a] font-mono flex items-center gap-1 mt-0.5">
                              <Phone className="w-3 h-3 text-[#71717a]" />
                              <span>{ord.clientPhone || '—'}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-mono text-[11px] font-bold text-[#121214]">
                              #{ord.id.slice(0, 8).toUpperCase()}
                            </div>
                            <div className="text-[11px] text-[#71717a] mt-0.5">
                              {ord.servicesUsed || 1} service(s) · <span className="font-semibold text-[#121214]">{ord.status}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                (ord.paymentMode || '').toLowerCase() === 'upi'
                                  ? 'bg-[#e8276b]/10 text-[#e8276b] border-[#e8276b]/20'
                                  : 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                              }`}
                            >
                              {ord.paymentMode || 'CASH'}
                            </span>
                          </td>
                          <td className="py-3.5 px-6 text-right">
                            <div className="font-black text-[#121214]">₹{(ord.totalAmountINR || 0).toLocaleString('en-IN')}</div>
                            <div className="text-[10px] text-[#71717a] mt-0.5">
                              Paid: ₹{(ord.advanceINR || 0).toLocaleString('en-IN')}
                              {ord.balanceDueINR > 0 && (
                                <span className="text-[#121214] font-bold"> · Due: ₹{ord.balanceDueINR.toLocaleString('en-IN')}</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              })()}
            </div>

            <div className="px-6 py-3.5 border-t border-black/[0.16] bg-[#faf8f9] flex items-center justify-between text-xs text-[#71717a]">
              <span>Date: <strong className="text-[#121214]">{drilldown.row.formattedDate}</strong></span>
              <button
                type="button"
                onClick={() => setDrilldown(null)}
                className="px-4 py-1.5 bg-[#121214] text-white font-bold rounded-xl text-xs hover:bg-black transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
