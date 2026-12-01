import React, { useState, useEffect, useMemo } from 'react';
import { fetchFounderMetrics, fetchShops, BackendFounderMetrics, BackendShopRecord } from '@/lib/api';
import {
  Users,
  UserPlus,
  Sparkles,
  TrendingUp,
  Calendar,
  Download,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Search,
} from 'lucide-react';
import UserDrilldownModal from '@/components/UserDrilldownModal';

interface DailyMetricRow {
  date: string;
  formattedDate: string;
  newUsers: number;
  activeUsers: number;
  premiumConversions: number;
  premiumChurned: number;
  totalUsers: number;
  conversionRate: string;
}

export default function DailyUserMetricsView() {
  const [metrics, setMetrics] = useState<BackendFounderMetrics | null>(null);
  const [shops, setShops] = useState<BackendShopRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchFounderMetrics(), fetchShops()]).then(([m, s]) => {
      if (m) setMetrics(m);
      if (s) setShops(s);
      setLoading(false);
    });
  }, []);

  const [drilldownState, setDrilldownState] = useState<{
    isOpen: boolean;
    title: string;
    subtitle: string;
    dateStr: string;
    dateIso: string;
    metricType: 'new' | 'active';
    count: number;
  }>({
    isOpen: false,
    title: '',
    subtitle: '',
    dateStr: '',
    dateIso: '',
    metricType: 'active',
    count: 0,
  });

  const [dateRange, setDateRange] = useState('Last 14 Days');
  const [windowDays, setWindowDays] = useState<number>(14);

  // Compute real daily breakdown for ALL calendar dates up to Today
  const realDailyRows: DailyMetricRow[] = useMemo(() => {
    if (!shops.length) return [];

    const newByDate: { [dateStr: string]: number } = {};
    const activeByDate: { [dateStr: string]: number } = {};
    let minDateStr = new Date().toISOString().slice(0, 10);

    shops.forEach((s) => {
      const d = (s.registeredDateIso || new Date().toISOString()).slice(0, 10);
      if (d < minDateStr) minDateStr = d;
      newByDate[d] = (newByDate[d] || 0) + 1;
      if (s.activityToday === 'Active') {
        activeByDate[d] = (activeByDate[d] || 0) + 1;
      }
    });

    const today = new Date();
    const todayIso = today.toISOString().slice(0, 10);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayIso = yesterday.toISOString().slice(0, 10);

    const daysLimit = windowDays;
    const rangeStart = new Date(today);
    rangeStart.setDate(rangeStart.getDate() - (daysLimit - 1));
    const rangeStartIso = rangeStart.toISOString().slice(0, 10);

    const startIso = minDateStr < rangeStartIso ? minDateStr : rangeStartIso;
    const rows: DailyMetricRow[] = [];
    let runningTotal = 0;
    let runningActive = 0;

    const cursor = new Date(`${startIso}T00:00:00Z`);
    const end = new Date(`${todayIso}T00:00:00Z`);

    while (cursor <= end) {
      const iso = cursor.toISOString().slice(0, 10);
      const newCount = newByDate[iso] || 0;
      const activeAdded = activeByDate[iso] || 0;
      runningTotal += newCount;
      runningActive += activeAdded;

      if (iso >= rangeStartIso || newCount > 0) {
        const labelBase = cursor.toLocaleDateString('en-GB', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        });
        const formattedDate =
          iso === todayIso
            ? `Today, ${labelBase.replace(/^[A-Za-z]+,\s*/, '')}`
            : iso === yesterdayIso
            ? `Yesterday, ${labelBase.replace(/^[A-Za-z]+,\s*/, '')}`
            : labelBase;

        rows.push({
          date: iso,
          formattedDate,
          newUsers: newCount,
          activeUsers: runningActive,
          premiumConversions: 0,
          premiumChurned: 0,
          totalUsers: runningTotal,
          conversionRate: '0.0%',
        });
      }

      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return rows.reverse();
  }, [shops, dateRange]);

  const handleOpenDrilldown = (row: DailyMetricRow, type: 'new' | 'active') => {
    const isNew = type === 'new';
    setDrilldownState({
      isOpen: true,
      title: isNew
        ? `New Registered Users on ${row.formattedDate}`
        : `Active Users on ${row.formattedDate}`,
      subtitle: isNew
        ? `Listing studios and beauticians who completed mobile registration on this date.`
        : `Listing studios actively creating invoices, taking bookings, and managing billing on this date.`,
      dateStr: row.formattedDate,
      dateIso: row.date,
      metricType: type,
      count: isNew ? row.newUsers : row.activeUsers,
    });
  };

  const handleExportFullTable = () => {
    const headers = ['Date,New Users,Active Users,Premium Conversions,Premium Churned,Total Users,Conversion Rate'];
    const rows = realDailyRows.map(
      (r) =>
        `"${r.formattedDate}",${r.newUsers},${r.activeUsers},${r.premiumConversions},${r.premiumChurned},${r.totalUsers},"${r.conversionRate}"`
    );
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shilpi-daily-user-metrics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Range Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-black/[0.16]">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#121214] tracking-tight">Daily User Metrics</h1>
          <p className="text-xs text-[#71717a] mt-0.5">
            Real-time daily active studio counts, onboarding volume, and subscription conversions.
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
              else if (v === 'This Quarter (Q4 2026)') setWindowDays(90);
            }}
            className="px-3 py-2 text-xs font-semibold text-[#121214] bg-white border border-black/[0.18] rounded-xl hover:border-[#e8276b]/40 focus:outline-none transition-colors"
          >
            <option>Last 7 Days</option>
            <option>Last 14 Days</option>
            <option>Last 30 Days</option>
            <option>This Quarter (Q4 2026)</option>
          </select>

          <button
            type="button"
            onClick={handleExportFullTable}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#121214] bg-white border border-black/[0.18] rounded-xl hover:border-[#e8276b]/40 hover:bg-[#faf8f9] transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#e8276b]" />
            <span>Export Table</span>
          </button>
        </div>
      </div>

      {/* Exactly 4 Top KPI Cards as requested */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        {/* Card 1: Total Users */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] relative overflow-hidden group hover:border-[#e8276b]/40 transition-all min-w-0">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-[#71717a] uppercase tracking-wider truncate">Total Users</span>
            <div className="w-8 h-8 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center group-hover:bg-[#e8276b]/10 group-hover:text-[#e8276b] transition-colors shrink-0">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#121214] tracking-tight truncate">
            {metrics ? metrics.totalSalons.toLocaleString() : shops.length}
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center font-bold text-[#e8276b] bg-[#ffeef4] px-2 py-0.5 rounded-md">
              <ArrowUpRight className="w-3 h-3 mr-0.5" /> 100% Verified
            </span>
            <span className="text-[#71717a]">Live Studios in DB</span>
          </div>
        </div>

        {/* Card 2: New Subscribers */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] relative overflow-hidden group hover:border-[#e8276b]/40 transition-all min-w-0">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-[#71717a] uppercase tracking-wider truncate">Active Free Plan</span>
            <div className="w-8 h-8 rounded-xl bg-[#e8276b]/10 text-[#e8276b] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#121214] tracking-tight truncate">
            {metrics ? metrics.freePlanUsers : shops.length}
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center font-bold text-[#e8276b] bg-[#ffeef4] px-2 py-0.5 rounded-md">
              <ArrowUpRight className="w-3 h-3 mr-0.5" /> 100 Order Quota
            </span>
            <span className="text-[#71717a]">active beauty studios</span>
          </div>
        </div>

        {/* Card 3: Total Subscribers */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] relative overflow-hidden group hover:border-[#e8276b]/40 transition-all min-w-0">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-[#71717a] uppercase tracking-wider truncate">Pro Subscribers</span>
            <div className="w-8 h-8 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#121214] tracking-tight truncate">
            {metrics ? metrics.subscribers : 0}
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center font-bold text-[#71717a] bg-black/[0.04] px-2 py-0.5 rounded-md">
              0% paid
            </span>
            <span className="text-[#71717a]">free trial period</span>
          </div>
        </div>

        {/* Card 4: Users Growth */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] relative overflow-hidden group hover:border-[#e8276b]/40 transition-all min-w-0">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-[#71717a] uppercase tracking-wider truncate">Active Studios</span>
            <div className="w-8 h-8 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#121214] tracking-tight truncate">
            {metrics ? `${metrics.activeSalons} Active` : `${shops.filter((s) => s.activityToday === 'Active').length} Active`}
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center font-bold text-[#e8276b] bg-[#ffeef4] px-2 py-0.5 rounded-md">
              <ArrowUpRight className="w-3 h-3 mr-0.5" /> 100% Active
            </span>
            <span className="text-[#71717a]">all taking bookings</span>
          </div>
        </div>
      </div>

      {/* Daily Metrics Historical Table */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-5 border-b border-black/[0.16] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-[#121214]">Daily Breakdown & User Conversions</h3>
            <p className="text-xs text-[#71717a] mt-0.5">
              Historical ledger of user onboarding, daily active beauty studios, and subscriber churn.
            </p>
          </div>
          <div className="text-xs font-bold text-[#71717a] bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16]">
            Showing {realDailyRows.length} Daily Snapshots
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#faf8f9] border-b border-black/[0.16] text-[#71717a] font-bold text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-6">Date</th>
                <th className="py-3.5 px-4 text-center">New Users</th>
                <th className="py-3.5 px-4 text-center">Active Users</th>
                <th className="py-3.5 px-4 text-center">Premium Conversions</th>
                <th className="py-3.5 px-4 text-center">Premium Churned</th>
                <th className="py-3.5 px-6 text-right">Total Users</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {realDailyRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#71717a]">
                    {loading ? 'Loading live daily user metrics from AWS RDS...' : 'No daily registration records found in database.'}
                  </td>
                </tr>
              ) : (
                realDailyRows.map((row, idx) => (
                <tr key={row.date} className="hover:bg-[#faf8f9]/70 transition-colors group">
                  {/* Date Column */}
                  <td className="py-4 px-6 font-semibold text-[#121214]">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#71717a]" />
                      <span>{row.formattedDate}</span>
                      {idx === 0 && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-[#e8276b]/10 text-[#e8276b] font-bold">
                          Live
                        </span>
                      )}
                    </div>
                  </td>

                  {/* New Users (Clickable Button) */}
                  <td className="py-4 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => handleOpenDrilldown(row, 'new')}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-black/[0.04] text-[#121214] border border-black/[0.18] font-black hover:bg-black/[0.08] hover:border-black/[0.18] transition-all shadow-xs group-hover:scale-105"
                      title={`View ${row.newUsers} newly onboarded users on ${row.formattedDate}`}
                    >
                      <span>+{row.newUsers}</span>
                      <ExternalLink className="w-3 h-3 text-[#121214] opacity-70 group-hover:opacity-100" />
                    </button>
                  </td>

                  {/* Active Users (Clickable Button) */}
                  <td className="py-4 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => handleOpenDrilldown(row, 'active')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-xl bg-[#e8276b]/10 text-[#e8276b] border border-[#e8276b]/20 font-black hover:bg-[#e8276b] hover:text-white transition-all shadow-xs group-hover:scale-105"
                      title={`View ${row.activeUsers.toLocaleString()} active users on ${row.formattedDate}`}
                    >
                      <span>{row.activeUsers.toLocaleString()}</span>
                      <ExternalLink className="w-3 h-3 opacity-70 group-hover:opacity-100" />
                    </button>
                  </td>

                  {/* Premium Conversions */}
                  <td className="py-4 px-4 text-center">
                    <span className="inline-flex items-center gap-1 font-bold text-[#e8276b] bg-[#ffeef4] px-2.5 py-1 rounded-xl border border-[#e8276b]/25">
                      <Sparkles className="w-3 h-3 text-[#e8276b]" />
                      +{row.premiumConversions}
                    </span>
                  </td>

                  {/* Premium Churned */}
                  <td className="py-4 px-4 text-center">
                    {row.premiumChurned > 0 ? (
                      <span className="inline-flex items-center gap-1 font-bold text-[#a50f45] bg-[#ffeef4] px-2.5 py-1 rounded-xl border border-[#e8276b]/30">
                        -{row.premiumChurned}
                      </span>
                    ) : (
                      <span className="text-[#a1a1aa] font-medium">—</span>
                    )}
                  </td>

                  {/* Total Users */}
                  <td className="py-4 px-6 text-right font-black text-sm text-[#121214]">
                    {row.totalUsers.toLocaleString()}
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer Summary */}
        <div className="p-4 bg-[#faf8f9] border-t border-black/[0.16] flex flex-col sm:flex-row sm:items-center justify-between text-xs text-[#71717a] gap-2">
          <div className="flex items-center gap-4">
            <span>
              Total New Signups (Period): <strong className="text-[#121214]">{realDailyRows.reduce((acc, r) => acc + r.newUsers, 0)} Users</strong>
            </span>
            <span>
              Net Premium Conversions: <strong className="text-[#e8276b] font-bold">{metrics ? metrics.subscribers : 0} Subscriptions</strong>
            </span>
          </div>
          <div>All figures synced with Shilpi Production DB</div>
        </div>
      </div>

      {/* User Drilldown Modal Component */}
      <UserDrilldownModal
        isOpen={drilldownState.isOpen}
        onClose={() => setDrilldownState((prev) => ({ ...prev, isOpen: false }))}
        title={drilldownState.title}
        subtitle={drilldownState.subtitle}
        dateStr={drilldownState.dateStr}
        dateIso={drilldownState.dateIso}
        metricType={drilldownState.metricType}
        count={drilldownState.count}
      />
    </div>
  );
}
