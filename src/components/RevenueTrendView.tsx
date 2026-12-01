import React, { useState, useMemo, useEffect } from 'react';
import {
  fetchShops,
  fetchFounderMetrics,
  BackendShopRecord,
  BackendFounderMetrics,
} from '@/lib/api';
import {
  TrendingUp,
  Calendar,
  IndianRupee,
  ArrowUpRight,
  ArrowDownRight,
  Download,
  CalendarDays,
  Sparkles,
  Filter,
  Award,
  X,
  Crown,
} from 'lucide-react';

type TrendMode = 'mom' | 'wom' | 'dow';
type CompareMode = 'previous_period' | 'previous_year' | 'none';

interface RevenueRow {
  key: string;
  period: string;
  shortLabel: string;
  revenue: string;
  revenueRaw: number;
  change: string;
  isPositive: boolean;
  growth: string;
  subCount: number;
  subRevenue: string;
  year: string;
  month?: string;
  subscribers: Array<{
    id: string;
    shop: string;
    owner: string;
    phone: string;
    city: string;
    plan: string;
    expiry: string;
    amountINR: number;
  }>;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function RevenueTrendView() {
  const currentYearStr = String(new Date().getFullYear());
  const currentMonthStr = MONTH_NAMES[new Date().getMonth()];

  const [trendMode, setTrendMode] = useState<TrendMode>('mom');
  const [selectedYear, setSelectedYear] = useState<string>(currentYearStr);
  const [selectedMonth, setSelectedMonth] = useState<string>('All Months');
  const [selectedWeek, setSelectedWeek] = useState<string>('All Weeks');
  const [compareMode, setCompareMode] = useState<CompareMode>('previous_period');
  const [hoveredPoint, setHoveredPoint] = useState<{ period: string; revenue: string; x: number; y: number } | null>(null);
  const [selectedPeriodRow, setSelectedPeriodRow] = useState<RevenueRow | null>(null);

  const [shops, setShops] = useState<BackendShopRecord[]>([]);
  const [metrics, setMetrics] = useState<BackendFounderMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchShops(), fetchFounderMetrics()]).then(([s, m]) => {
      setShops(s || []);
      if (m) setMetrics(m);
      setLoading(false);
    });
  }, []);

  const proShops = useMemo(() => shops.filter((s) => s.plan === 'Pro Plan'), [shops]);

  const perSubAmount = useMemo(() => {
    if (proShops.length > 0 && metrics?.revenueOnSubscription) {
      return Math.round(metrics.revenueOnSubscription / proShops.length);
    }
    return 4999;
  }, [proShops.length, metrics?.revenueOnSubscription]);

  const availableYears = useMemo(() => {
    const yrs = new Set<string>([currentYearStr]);
    proShops.forEach((s) => {
      const dt = new Date(s.registeredDateIso || Date.now());
      if (!isNaN(dt.getTime())) yrs.add(String(dt.getFullYear()));
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [proShops, currentYearStr]);

  // Helper to attach comparison (Previous Period, Previous Year, None)
  const applyCompare = (
    rawList: Array<{
      key: string;
      period: string;
      shortLabel: string;
      raw: number;
      year: string;
      month?: string;
      subscribers: RevenueRow['subscribers'];
    }>,
    lookupPrevYearRaw: (itemKey: string, year: string, month?: string) => number
  ): RevenueRow[] => {
    return rawList.map((e, idx) => {
      let baseline: number | null = null;
      if (compareMode === 'previous_period') {
        baseline = idx > 0 ? rawList[idx - 1].raw : 0;
      } else if (compareMode === 'previous_year') {
        baseline = lookupPrevYearRaw(e.key, e.year, e.month);
      }

      const diff = baseline === null ? 0 : e.raw - baseline;
      const pct =
        baseline !== null && baseline > 0
          ? `${diff >= 0 ? '+' : ''}${((diff / baseline) * 100).toFixed(1)}%`
          : baseline !== null && e.raw > 0
          ? '+100.0%'
          : '0.0%';

      return {
        key: e.key,
        period: e.period,
        shortLabel: e.shortLabel,
        revenue: `₹${e.raw.toLocaleString('en-IN')}`,
        revenueRaw: e.raw,
        change:
          compareMode === 'none'
            ? '—'
            : `${diff >= 0 ? '+' : '-'}₹${Math.abs(diff).toLocaleString('en-IN')}`,
        isPositive: diff >= 0,
        growth: compareMode === 'none' ? '—' : pct,
        subCount: e.subscribers.length,
        subRevenue: `₹${e.raw.toLocaleString('en-IN')}`,
        year: e.year,
        month: e.month,
        subscribers: e.subscribers,
      };
    });
  };

  // Build rows based on Trend Mode (MoM = 12 months, WoM = Weeks in Month, DoW = Daily in Calendar Week)
  const displayData: RevenueRow[] = useMemo(() => {
    const activeYearNum = Number(selectedYear) || Number(currentYearStr);

    const mapShopEntry = (s: BackendShopRecord) => ({
      id: s.id,
      shop: s.shop || s.businessName || s.name,
      owner: s.ownerName || s.name,
      phone: s.phone,
      city: s.city || s.location || '—',
      plan: s.plan,
      expiry: s.planExpiry,
      amountINR: perSubAmount,
    });

    if (trendMode === 'mom') {
      // Always generate all 12 calendar months for selectedYear
      const months = MONTH_NAMES.map((mName, mIdx) => {
        const subs = proShops
          .filter((s) => {
            const dt = new Date(s.registeredDateIso || Date.now());
            return dt.getFullYear() === activeYearNum && dt.getMonth() === mIdx;
          })
          .map(mapShopEntry);

        return {
          key: `${activeYearNum}-${String(mIdx + 1).padStart(2, '0')}`,
          period: `${mName} ${activeYearNum}`,
          shortLabel: mName,
          raw: subs.length * perSubAmount,
          year: String(activeYearNum),
          month: mName,
          subscribers: subs,
        };
      });

      const filteredMonths =
        selectedMonth === 'All Months'
          ? months
          : months.filter((m) => m.month === selectedMonth);

      return applyCompare(filteredMonths, (_k, yr, mo) => {
        const prevYr = Number(yr) - 1;
        const mIdx = MONTH_NAMES.indexOf(mo || '');
        if (mIdx < 0) return 0;
        const prevSubs = proShops.filter((s) => {
          const dt = new Date(s.registeredDateIso || Date.now());
          return dt.getFullYear() === prevYr && dt.getMonth() === mIdx;
        });
        return prevSubs.length * perSubAmount;
      });
    }

    if (trendMode === 'wom') {
      // Weekly in Month (Weeks 1..5 of selectedMonth or currentMonth)
      const targetMonthName = selectedMonth === 'All Months' ? currentMonthStr : selectedMonth;
      const targetMonthIdx = Math.max(0, MONTH_NAMES.indexOf(targetMonthName));

      const weeks = [1, 2, 3, 4, 5].map((wkNum) => {
        const subs = proShops
          .filter((s) => {
            const dt = new Date(s.registeredDateIso || Date.now());
            if (dt.getFullYear() !== activeYearNum || dt.getMonth() !== targetMonthIdx) return false;
            const wkOfMonth = Math.min(5, Math.ceil(dt.getDate() / 7));
            return wkOfMonth === wkNum;
          })
          .map(mapShopEntry);

        return {
          key: `${activeYearNum}-${targetMonthIdx + 1}-W${wkNum}`,
          period: `Week ${wkNum} · ${targetMonthName} ${activeYearNum}`,
          shortLabel: `Wk ${wkNum}`,
          raw: subs.length * perSubAmount,
          year: String(activeYearNum),
          month: targetMonthName,
          subscribers: subs,
        };
      });

      const filteredWeeks =
        selectedWeek === 'All Weeks'
          ? weeks
          : weeks.filter((w) => w.period.startsWith(selectedWeek));

      return applyCompare(filteredWeeks, (_k, yr) => {
        const prevYr = Number(yr) - 1;
        return (
          proShops.filter((s) => {
            const dt = new Date(s.registeredDateIso || Date.now());
            return dt.getFullYear() === prevYr && dt.getMonth() === targetMonthIdx;
          }).length * perSubAmount
        );
      });
    }

    // DoW: Daily in Calendar Week (7 days within selected month & calendar week)
    const targetMonthName = selectedMonth === 'All Months' ? currentMonthStr : selectedMonth;
    const targetMonthIdx = Math.max(0, MONTH_NAMES.indexOf(targetMonthName));
    const weekNumber =
      selectedWeek !== 'All Weeks' ? Number(selectedWeek.replace('Week ', '')) || 1 : 1;

    const startDay = (weekNumber - 1) * 7 + 1;
    const daysInMonth = new Date(activeYearNum, targetMonthIdx + 1, 0).getDate();
    const endDay = Math.min(daysInMonth, startDay + 6);

    const days: Array<{
      key: string;
      period: string;
      shortLabel: string;
      raw: number;
      year: string;
      month: string;
      subscribers: RevenueRow['subscribers'];
    }> = [];

    for (let dayNum = startDay; dayNum <= endDay; dayNum++) {
      const dtObj = new Date(activeYearNum, targetMonthIdx, dayNum);
      const dayLabel = dtObj.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
      });
      const shortLbl = dtObj.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit' });
      const subs = proShops
        .filter((s) => {
          const dt = new Date(s.registeredDateIso || Date.now());
          return (
            dt.getFullYear() === activeYearNum &&
            dt.getMonth() === targetMonthIdx &&
            dt.getDate() === dayNum
          );
        })
        .map(mapShopEntry);

      days.push({
        key: `${activeYearNum}-${targetMonthIdx + 1}-${dayNum}`,
        period: dayLabel,
        shortLabel: shortLbl,
        raw: subs.length * perSubAmount,
        year: String(activeYearNum),
        month: targetMonthName,
        subscribers: subs,
      });
    }

    return applyCompare(days, () => 0);
  }, [
    trendMode,
    selectedYear,
    selectedMonth,
    selectedWeek,
    compareMode,
    proShops,
    perSubAmount,
    currentYearStr,
    currentMonthStr,
  ]);

  // 4 Summary KPI Cards: Total Revenue, Latest Period, Growth vs Previous, Best Period
  const totalRevenueNumber = displayData.reduce((acc, row) => acc + row.revenueRaw, 0);
  const totalRevenueFormatted =
    totalRevenueNumber >= 10000000
      ? `₹${(totalRevenueNumber / 10000000).toFixed(2)} Cr`
      : `₹${totalRevenueNumber.toLocaleString('en-IN')}`;

  const latestRow = displayData[displayData.length - 1];
  const latestPeriod = latestRow?.revenue || '₹0';
  const latestPeriodLabel = latestRow?.period || '—';
  const growthVsPrevious = latestRow?.growth || '0.0%';
  const isPositiveGrowth = latestRow?.isPositive ?? true;

  const bestRow = useMemo(() => {
    if (displayData.length === 0) return null;
    return displayData.reduce((best, cur) => (cur.revenueRaw > best.revenueRaw ? cur : best), displayData[0]);
  }, [displayData]);

  // SVG Line Chart coordinates (chronological left -> right)
  const chartPoints = useMemo(() => {
    const list = displayData;
    if (list.length === 0) return [];
    const maxVal = Math.max(1000, ...list.map((d) => d.revenueRaw)) * 1.15;
    const width = 800;
    const height = 210;
    const paddingX = 44;
    const paddingY = 28;

    return list.map((item, idx) => {
      const x =
        list.length === 1
          ? width / 2
          : paddingX + (idx / (list.length - 1)) * (width - paddingX * 2);
      const y =
        height -
        paddingY -
        (item.revenueRaw / Math.max(maxVal, 1)) * (height - paddingY * 2);
      return { ...item, x, y };
    });
  }, [displayData]);

  const linePath = useMemo(() => {
    if (chartPoints.length === 0) return '';
    return chartPoints.reduce(
      (acc, pt, idx) => (idx === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`),
      ''
    );
  }, [chartPoints]);

  const areaPath = useMemo(() => {
    if (chartPoints.length === 0) return '';
    const first = chartPoints[0];
    const last = chartPoints[chartPoints.length - 1];
    return `${linePath} L ${last.x} 182 L ${first.x} 182 Z`;
  }, [chartPoints, linePath]);

  const handleExportCSV = () => {
    const headers = ['Period,Revenue,Change,Growth,Subscribers'];
    const rows = displayData.map(
      (r) => `"${r.period}","${r.revenue}","${r.change}","${r.growth}",${r.subCount}`
    );
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shilpi-revenue-trend-${trendMode}-${selectedYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-black/[0.16]">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#121214] tracking-tight">Revenue Trend</h1>
          <p className="text-xs text-[#71717a] mt-0.5">
            Subscription revenue performance across Month over Month, Weekly in Month, and Daily in Calendar Week.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#121214] bg-white border border-black/[0.18] rounded-xl hover:border-[#e8276b]/40 hover:bg-[#faf8f9] transition-colors self-start lg:self-auto"
        >
          <Download className="w-3.5 h-3.5 text-[#e8276b]" />
          <span>Export {trendMode.toUpperCase()} CSV</span>
        </button>
      </div>

      {/* 1. Comparison Mode Tabs + Year / Month / Calendar Week / Compare Filters */}
      <div className="bg-white p-3 rounded-2xl border border-black/[0.16] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Mode Switcher Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#faf8f9] border border-black/[0.14] rounded-xl text-xs font-semibold overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setTrendMode('mom')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              trendMode === 'mom'
                ? 'bg-[#121214] text-white'
                : 'text-[#52525b] hover:text-[#121214]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Month over Month</span>
          </button>

          <button
            type="button"
            onClick={() => setTrendMode('wom')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              trendMode === 'wom'
                ? 'bg-[#121214] text-white'
                : 'text-[#52525b] hover:text-[#121214]'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Weekly in Month</span>
          </button>

          <button
            type="button"
            onClick={() => setTrendMode('dow')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 ${
              trendMode === 'dow'
                ? 'bg-[#121214] text-white'
                : 'text-[#52525b] hover:text-[#121214]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Daily in Calendar Week</span>
          </button>
        </div>

        {/* Side Filters: Year, Month, Calendar Week, Compare */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 text-xs text-[#52525b]">
            <Filter className="w-3.5 h-3.5 text-[#e8276b]" />
          </div>

          <select
            aria-label="Select Year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-semibold text-[#121214] bg-[#faf8f9] border border-black/[0.18] rounded-xl focus:outline-none focus:border-[#e8276b]"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <select
            aria-label="Select Month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-semibold text-[#121214] bg-[#faf8f9] border border-black/[0.18] rounded-xl focus:outline-none focus:border-[#e8276b]"
          >
            <option value="All Months">All Months</option>
            {MONTH_NAMES.map((mo) => (
              <option key={mo} value={mo}>
                {mo}
              </option>
            ))}
          </select>

          <select
            aria-label="Select Calendar Week"
            value={selectedWeek}
            onChange={(e) => setSelectedWeek(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-semibold text-[#121214] bg-[#faf8f9] border border-black/[0.18] rounded-xl focus:outline-none focus:border-[#e8276b]"
          >
            <option value="All Weeks">All Weeks</option>
            <option value="Week 1">Week 1</option>
            <option value="Week 2">Week 2</option>
            <option value="Week 3">Week 3</option>
            <option value="Week 4">Week 4</option>
            <option value="Week 5">Week 5</option>
          </select>

          <select
            aria-label="Compare Mode"
            value={compareMode}
            onChange={(e) => setCompareMode(e.target.value as CompareMode)}
            className="px-2.5 py-1.5 text-xs font-semibold text-[#121214] bg-[#ffeef4] border border-[#e8276b]/30 rounded-xl focus:outline-none focus:border-[#e8276b]"
          >
            <option value="previous_period">Compare: Previous Period</option>
            <option value="previous_year">Compare: Previous Year</option>
            <option value="none">Compare: None</option>
          </select>
        </div>
      </div>

      {/* 2. Four KPI Cards: Total Revenue, Latest Period, Growth vs Previous, Best Period */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#52525b] uppercase tracking-wider truncate">
              Total Revenue
            </span>
            <div className="w-7 h-7 rounded-lg bg-[#121214] text-white flex items-center justify-center shrink-0">
              <IndianRupee className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#121214] tabular-nums truncate">
            {totalRevenueFormatted}
          </div>
          <div className="mt-2 pt-2 border-t border-black/[0.12] text-[11px] text-[#71717a]">
            {selectedYear} · {displayData.length} periods
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#52525b] uppercase tracking-wider truncate">
              Latest Period
            </span>
            <div className="w-7 h-7 rounded-lg bg-[#ffeef4] border border-[#e8276b]/25 text-[#e8276b] flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#e8276b] tabular-nums truncate">
            {latestPeriod}
          </div>
          <div className="mt-2 pt-2 border-t border-black/[0.12] text-[11px] font-semibold text-[#121214] truncate">
            {latestPeriodLabel}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#52525b] uppercase tracking-wider truncate">
              Growth vs Previous
            </span>
            <div className="w-7 h-7 rounded-lg bg-[#ffeef4] text-[#e8276b] flex items-center justify-center shrink-0">
              {isPositiveGrowth ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
            </div>
          </div>
          <div className={`text-2xl font-bold tabular-nums truncate ${isPositiveGrowth ? 'text-[#e8276b]' : 'text-[#a50f45]'}`}>
            {growthVsPrevious}
          </div>
          <div className="mt-2 pt-2 border-t border-black/[0.12] text-[11px] text-[#71717a]">
            {compareMode === 'previous_year'
              ? 'vs Previous Year'
              : compareMode === 'none'
              ? 'Comparison disabled'
              : 'vs Previous Period'}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#52525b] uppercase tracking-wider truncate">
              Best Period
            </span>
            <div className="w-7 h-7 rounded-lg bg-[#faf8f9] border border-black/[0.14] text-[#121214] flex items-center justify-center shrink-0">
              <Award className="w-3.5 h-3.5 text-[#e8276b]" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#121214] tabular-nums truncate">
            {bestRow ? bestRow.revenue : '₹0'}
          </div>
          <div className="mt-2 pt-2 border-t border-black/[0.12] text-[11px] font-semibold text-[#121214] truncate">
            {bestRow ? bestRow.period : '—'}
          </div>
        </div>
      </div>

      {/* 3. SVG Line Chart */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16]">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm font-bold text-[#121214]">
              Subscription Revenue Line Curve ({selectedYear})
            </h2>
          </div>
          <span className="text-[11px] font-medium text-[#71717a]">Hover points for value</span>
        </div>

        <div className="w-full overflow-x-auto">
          <div className="min-w-[600px] h-56 relative">
            <svg viewBox="0 0 800 210" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="revenueLineGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e8276b" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#e8276b" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              <line x1="44" y1="28" x2="756" y2="28" stroke="#e4e4e7" strokeDasharray="4 4" />
              <line x1="44" y1="79" x2="756" y2="79" stroke="#e4e4e7" strokeDasharray="4 4" />
              <line x1="44" y1="130" x2="756" y2="130" stroke="#e4e4e7" strokeDasharray="4 4" />
              <line x1="44" y1="182" x2="756" y2="182" stroke="#121214" strokeOpacity="0.2" />

              {areaPath && <path d={areaPath} fill="url(#revenueLineGradient)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#e8276b"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {chartPoints.map((pt) => (
                <g key={pt.key} className="cursor-pointer">
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="4.5"
                    fill="#ffffff"
                    stroke="#e8276b"
                    strokeWidth="2.5"
                    onMouseEnter={() =>
                      setHoveredPoint({ period: pt.period, revenue: pt.revenue, x: pt.x, y: pt.y })
                    }
                    onMouseLeave={() => setHoveredPoint(null)}
                  />
                  <text
                    x={pt.x}
                    y="200"
                    textAnchor="middle"
                    className="text-[10px] font-semibold fill-[#71717a] select-none"
                  >
                    {pt.shortLabel}
                  </text>
                </g>
              ))}
            </svg>

            {hoveredPoint && (
              <div
                className="absolute pointer-events-none -top-1 bg-[#121214] text-white text-xs px-2.5 py-1.5 rounded-xl shadow-lg -translate-x-1/2 -translate-y-full font-semibold z-20 whitespace-nowrap"
                style={{ left: `${(hoveredPoint.x / 800) * 100}%` }}
              >
                <div className="text-[10px] text-[#ff9db8]">{hoveredPoint.period}</div>
                <div className="tabular-nums">{hoveredPoint.revenue}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Period Table (Period, Revenue, Change, Growth) — Click row to view Subscriptions */}
      <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-black/[0.14] flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#121214]">
              {trendMode === 'mom'
                ? `12-Month Subscription Revenue (${selectedYear})`
                : trendMode === 'wom'
                ? 'Weekly Subscription Revenue'
                : 'Daily Subscription Revenue'}
            </h3>
            <p className="text-[11px] text-[#71717a]">
              Click any period row to inspect subscriptions recorded in that interval
            </p>
          </div>
          <span className="text-xs font-semibold text-[#52525b] tabular-nums">
            {displayData.length} periods
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[#52525b] font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-5">Period</th>
                <th className="py-3 px-5 text-right">Revenue</th>
                <th className="py-3 px-5 text-right">Change</th>
                <th className="py-3 px-5 text-right">Growth</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12] tabular-nums">
              {displayData.map((row) => (
                <tr
                  key={row.key}
                  onClick={() => setSelectedPeriodRow(row)}
                  className="hover:bg-[#ffeef4]/40 transition-colors cursor-pointer group"
                >
                  <td className="py-3 px-5 font-semibold text-[#121214] group-hover:text-[#e8276b]">
                    <div className="flex items-center gap-2">
                      <span>{row.period}</span>
                      {row.subCount > 0 && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b]">
                          {row.subCount} sub{row.subCount === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-5 text-right font-bold text-[#121214]">
                    {row.revenue}
                  </td>
                  <td className="py-3 px-5 text-right font-semibold text-[#52525b]">
                    {row.change}
                  </td>
                  <td className="py-3 px-5 text-right font-bold">
                    <span className={row.isPositive ? 'text-[#e8276b]' : 'text-[#a50f45]'}>
                      {row.growth}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Period Subscription Drilldown Modal */}
      {selectedPeriodRow && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedPeriodRow(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-2xl w-full border border-black/[0.18] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-black/[0.14] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#e8276b]" />
                <div>
                  <h3 className="text-sm font-bold text-[#121214]">
                    Subscriptions · {selectedPeriodRow.period}
                  </h3>
                  <p className="text-[11px] text-[#71717a]">
                    Total Revenue: {selectedPeriodRow.revenue} ({selectedPeriodRow.subCount} subscription{selectedPeriodRow.subCount === 1 ? '' : 's'})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPeriodRow(null)}
                className="p-1.5 rounded-lg hover:bg-[#faf8f9] text-[#52525b]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 max-h-80 overflow-y-auto">
              {selectedPeriodRow.subscribers.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#71717a]">
                  {loading
                    ? 'Loading subscription records...'
                    : `No paid Pro subscriptions recorded for ${selectedPeriodRow.period}.`}
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
                    <tr>
                      <th className="py-2 px-3">Studio</th>
                      <th className="py-2 px-3">Owner & Phone</th>
                      <th className="py-2 px-3">Plan</th>
                      <th className="py-2 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.12] tabular-nums">
                    {selectedPeriodRow.subscribers.map((sub) => (
                      <tr key={sub.id}>
                        <td className="py-2.5 px-3 font-semibold text-[#121214]">
                          {sub.shop}
                          <div className="text-[10px] text-[#71717a]">{sub.city}</div>
                        </td>
                        <td className="py-2.5 px-3 text-[#52525b]">
                          {sub.owner} · {sub.phone}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#e8276b]">{sub.plan}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#121214]">
                          ₹{sub.amountINR.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
