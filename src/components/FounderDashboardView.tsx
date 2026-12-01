import React, { useState, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import {
  UserPlus,
  KeyRound,
  Users,
  UserCheck,
  UserMinus,
  Sparkles,
  Crown,
  IndianRupee,
  ArrowUpRight,
  Building2,
  CalendarDays,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  ExternalLink,
  TrendingUp,
  BarChart3,
  AlertCircle,
  Download,
  Layers,
  PieChart,
} from 'lucide-react';
import AddUserModal from './AddUserModal';
import ResetPasswordModal from './ResetPasswordModal';
import {
  fetchFounderMetrics,
  fetchShops,
  fetchBookings,
  fetchDeletedUsers,
  fetchConsoleUsers,
  getCachedSnapshot,
  BackendFounderMetrics,
  BackendShopRecord,
  BackendBookingRecord,
  BackendDeletedUser,
  BackendConsoleUser,
} from '@/lib/api';
import { downloadExcelReport, downloadPdfReport } from '@/lib/exportReports';

interface FounderDashboardViewProps {
  currentUser?: {
    email: string;
    name?: string;
    role?: string;
    accessLevel?: string;
  };
  onViewStudio?: (shopId: string) => void;
}

type FounderSlideId =
  | 'all-time-sales'
  | 'daily-sales'
  | 'studios'
  | 'sales'
  | 'revenue';

const FOUNDER_SLIDES: Array<{ id: FounderSlideId; label: string }> = [
  { id: 'all-time-sales', label: 'All-Time Sales' },
  { id: 'daily-sales', label: 'Daily Sales' },
  { id: 'studios', label: 'Studios' },
  { id: 'sales', label: 'Sales' },
  { id: 'revenue', label: 'Revenue' },
];

export const FounderDashboardView: React.FC<FounderDashboardViewProps> = ({
  currentUser,
  onViewStudio,
}) => {
  const [showAddUser, setShowAddUser] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [activeSlide, setActiveSlide] = useState<FounderSlideId>('all-time-sales');
  const [topExportOpen, setTopExportOpen] = useState(false);
  const [monthlyTarget, setMonthlyTarget] = useState<number>(50000);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [consoleUsers, setConsoleUsers] = useState<BackendConsoleUser[]>([]);
  const [lastCreatedUserMsg, setLastCreatedUserMsg] = useState('');

  // Real Backend Data State (initialized synchronously from warm cache/localStorage when available)
  const initialMetrics = getCachedSnapshot<BackendFounderMetrics>('founder-metrics');
  const initialShops = getCachedSnapshot<BackendShopRecord[]>('shops');
  const initialBookings = getCachedSnapshot<BackendBookingRecord[]>('bookings');
  const initialDeleted = getCachedSnapshot<BackendDeletedUser[]>('deleted-users');
  const [metrics, setMetrics] = useState<BackendFounderMetrics | null>(initialMetrics);
  const [shops, setShops] = useState<BackendShopRecord[]>(initialShops || []);
  const [bookings, setBookings] = useState<BackendBookingRecord[]>(initialBookings || []);
  const [deletedUsers, setDeletedUsers] = useState<BackendDeletedUser[]>(initialDeleted || []);
  const [loading, setLoading] = useState(!initialMetrics);

  const rootRef = useRef<HTMLDivElement>(null);
  const slidePanelRef = useRef<HTMLDivElement>(null);
  const topExportRef = useRef<HTMLDivElement>(null);

  const activeSlideIndex = FOUNDER_SLIDES.findIndex((s) => s.id === activeSlide);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const ctx = gsap.context(() => {
      gsap.from('.founder-header', {
        y: 12,
        opacity: 0,
        duration: 0.45,
        ease: 'power3.out',
      });
      gsap.from('.founder-kpi-card', {
        y: 14,
        opacity: 0,
        duration: 0.45,
        stagger: 0.045,
        delay: 0.08,
        ease: 'power3.out',
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!slidePanelRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        slidePanelRef.current,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }
      );
    }, slidePanelRef);
    return () => ctx.revert();
  }, [activeSlide]);

  const loadRealData = async () => {
    setLoading(true);
    const [realMetrics, realShops, realBookings, realDeleted, realUsers] = await Promise.all([
      fetchFounderMetrics(),
      fetchShops(),
      fetchBookings(),
      fetchDeletedUsers(),
      fetchConsoleUsers(),
    ]);
    if (realMetrics) setMetrics(realMetrics);
    if (realShops) setShops(realShops);
    if (realBookings) setBookings(realBookings);
    if (realDeleted) setDeletedUsers(realDeleted);
    if (realUsers) setConsoleUsers(realUsers);
    setLoading(false);
  };

  useEffect(() => {
    loadRealData();
  }, []);

  useEffect(() => {
    if (!topExportOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (topExportRef.current && !topExportRef.current.contains(e.target as Node)) {
        setTopExportOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [topExportOpen]);

  // ---------------------------------------------------------------------------
  // 1. ALL-TIME SALES ROWS (Monthly + Cumulative All-Time row matching Daily Sales columns)
  // ---------------------------------------------------------------------------
  const allTimeSalesRows = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const groups = new Map<
      string,
      {
        sortKey: string;
        period: string;
        bills: number;
        revenue: number;
        paidCount: number;
        pendingCount: number;
        studioRevenue: Map<string, number>;
      }
    >();

    for (const b of bookings) {
      const iso = (b.createdAt || new Date().toISOString()).slice(0, 10);
      const dt = new Date(`${iso}T00:00:00Z`);
      const year = isNaN(dt.getTime()) ? new Date().getUTCFullYear() : dt.getUTCFullYear();
      const monthIdx = isNaN(dt.getTime()) ? new Date().getUTCMonth() : dt.getUTCMonth();
      const sortKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
      const period = `${monthNames[monthIdx]} ${year}`;

      if (!groups.has(sortKey)) {
        groups.set(sortKey, {
          sortKey,
          period,
          bills: 0,
          revenue: 0,
          paidCount: 0,
          pendingCount: 0,
          studioRevenue: new Map(),
        });
      }
      const g = groups.get(sortKey)!;
      const amt = Number(b.totalAmountINR || 0);
      g.bills += 1;
      g.revenue += amt;
      if ((b.balanceDueINR || 0) > 0) {
        g.pendingCount += 1;
      } else {
        g.paidCount += 1;
      }
      const studio = b.shopName || b.beauticianName || 'Studio';
      g.studioRevenue.set(studio, (g.studioRevenue.get(studio) || 0) + amt);
    }

    const monthlyRows = Array.from(groups.values())
      .map((g) => {
        let topStudio = '—';
        let topRev = -1;
        for (const [name, rev] of g.studioRevenue.entries()) {
          if (rev > topRev) {
            topRev = rev;
            topStudio = name;
          }
        }
        return {
          key: g.sortKey,
          period: g.period,
          bills: g.bills,
          revenue: g.revenue,
          avgBill: g.bills > 0 ? Math.round(g.revenue / g.bills) : 0,
          paidCount: g.paidCount,
          pendingCount: g.pendingCount,
          topStudio,
          isTotal: false,
        };
      })
      .sort((a, b) => b.key.localeCompare(a.key));

    // Cumulative All-Time Top Studio
    const allStudioRev = new Map<string, number>();
    let totalBills = 0;
    let totalRevenue = 0;
    let totalPaid = 0;
    let totalPending = 0;
    for (const b of bookings) {
      const amt = Number(b.totalAmountINR || 0);
      totalBills += 1;
      totalRevenue += amt;
      if ((b.balanceDueINR || 0) > 0) totalPending += 1;
      else totalPaid += 1;
      const studio = b.shopName || b.beauticianName || 'Studio';
      allStudioRev.set(studio, (allStudioRev.get(studio) || 0) + amt);
    }
    let overallTopStudio = '—';
    let bestRev = -1;
    for (const [name, rev] of allStudioRev.entries()) {
      if (rev > bestRev) {
        bestRev = rev;
        overallTopStudio = name;
      }
    }

    const summaryRow = {
      key: 'all-time-total',
      period: 'All-Time Total',
      bills: totalBills,
      revenue: totalRevenue,
      avgBill: totalBills > 0 ? Math.round(totalRevenue / totalBills) : 0,
      paidCount: totalPaid,
      pendingCount: totalPending,
      topStudio: overallTopStudio,
      isTotal: true,
    };

    return bookings.length > 0 ? [summaryRow, ...monthlyRows] : [];
  }, [bookings]);

  // ---------------------------------------------------------------------------
  // 2. DAILY SALES AGGREGATION (Date, Bills, Revenue, Avg Bill, Paid/Pending, Top Studio)
  // ---------------------------------------------------------------------------
  const dailySalesRows = useMemo(() => {
    const groups = new Map<
      string,
      {
        iso: string;
        label: string;
        bills: number;
        revenue: number;
        paidCount: number;
        pendingCount: number;
        studioRevenue: Map<string, number>;
      }
    >();

    for (const b of bookings) {
      const iso = (b.createdAt || new Date().toISOString()).slice(0, 10);
      if (!groups.has(iso)) {
        const dt = new Date(`${iso}T00:00:00Z`);
        const label = isNaN(dt.getTime())
          ? iso
          : dt.toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC',
            });
        groups.set(iso, {
          iso,
          label,
          bills: 0,
          revenue: 0,
          paidCount: 0,
          pendingCount: 0,
          studioRevenue: new Map(),
        });
      }
      const g = groups.get(iso)!;
      const amt = Number(b.totalAmountINR || 0);
      g.bills += 1;
      g.revenue += amt;
      if ((b.balanceDueINR || 0) > 0) {
        g.pendingCount += 1;
      } else {
        g.paidCount += 1;
      }
      const studio = b.shopName || b.beauticianName || 'Studio';
      g.studioRevenue.set(studio, (g.studioRevenue.get(studio) || 0) + amt);
    }

    return Array.from(groups.values())
      .map((g) => {
        let topStudio = '—';
        let topRev = -1;
        for (const [name, rev] of g.studioRevenue.entries()) {
          if (rev > topRev) {
            topRev = rev;
            topStudio = name;
          }
        }
        const avgBill = g.bills > 0 ? Math.round(g.revenue / g.bills) : 0;
        return {
          iso: g.iso,
          date: g.label,
          bills: g.bills,
          revenue: g.revenue,
          avgBill,
          paidCount: g.paidCount,
          pendingCount: g.pendingCount,
          topStudio,
        };
      })
      .sort((a, b) => b.iso.localeCompare(a.iso));
  }, [bookings]);

  // ---------------------------------------------------------------------------
  // 3. STUDIOS BREAKDOWN (Studio, Location, Bills, Revenue, Avg Bill, Share, View)
  // ---------------------------------------------------------------------------
  const studioRows = useMemo(() => {
    const totalGross = shops.reduce((sum, s) => sum + (s.totalRevenueNumeric || 0), 0);
    return [...shops]
      .sort((a, b) => (b.totalRevenueNumeric || 0) - (a.totalRevenueNumeric || 0))
      .map((s) => {
        const rev = s.totalRevenueNumeric || 0;
        const bills = s.totalOrders || 0;
        const avgBill = bills > 0 ? Math.round(rev / bills) : 0;
        const sharePct = totalGross > 0 ? ((rev / totalGross) * 100).toFixed(1) : '0.0';
        return {
          id: s.id,
          studio: s.shop || s.businessName || s.name,
          location: [s.city, s.state].filter((v) => v && v !== '—').join(', ') || s.location || '—',
          bills,
          revenue: rev,
          avgBill,
          sharePct,
          plan: s.plan,
        };
      });
  }, [shops]);

  // ---------------------------------------------------------------------------
  // 4. CHARTS DATA: Sales vs Date, Daily Sales & Deletions, Monthly Subscription Revenue
  // ---------------------------------------------------------------------------
  const dailyBarSeries = useMemo(() => {
    const deletionsByDate = new Map<string, number>();
    for (const d of deletedUsers) {
      const parsed = new Date(d.deletedDate);
      const iso = isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
      if (iso) {
        deletionsByDate.set(iso, (deletionsByDate.get(iso) || 0) + 1);
      }
    }

    const salesByDate = new Map(dailySalesRows.map((r) => [r.iso, r]));
    const allDates = Array.from(
      new Set([...dailySalesRows.map((r) => r.iso), ...Array.from(deletionsByDate.keys())])
    )
      .sort()
      .slice(-12);

    return allDates.map((iso) => {
      const sale = salesByDate.get(iso);
      const dt = new Date(`${iso}T00:00:00Z`);
      const shortDate = isNaN(dt.getTime())
        ? iso
        : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });
      return {
        iso,
        shortDate,
        revenue: sale?.revenue || 0,
        bills: sale?.bills || 0,
        deletions: deletionsByDate.get(iso) || 0,
      };
    });
  }, [dailySalesRows, deletedUsers]);

  const maxBarRevenue = useMemo(
    () => Math.max(1, ...dailyBarSeries.map((d) => d.revenue)),
    [dailyBarSeries]
  );

  // Account Deletions Pie Chart breakdown from AWS RDS deletedUsers & active/inactive base
  const deletionsPieData = useMemo(() => {
    const totalDeleted = deletedUsers.length;
    const selfDeleted = deletedUsers.filter((d) => d.deletedBy === 'Self (App Settings)').length;
    const adminDeleted = deletedUsers.filter((d) => d.deletedBy !== 'Self (App Settings)').length;
    const retainedStudios = metrics?.totalSalons ?? shops.length;
    const inactiveStudios = metrics?.inactiveSalons ?? 0;

    if (totalDeleted > 0) {
      const slices = [
        { label: 'Self Deleted', count: selfDeleted, color: '#e8276b' },
        { label: 'Admin Removed', count: adminDeleted, color: '#a50f45' },
        { label: 'Active Retained', count: Math.max(0, retainedStudios - inactiveStudios), color: '#121214' },
      ].filter((s) => s.count > 0);
      return { totalDeleted, retainedStudios, slices };
    }

    const activeCount = metrics?.activeSalons ?? shops.filter((s) => s.activityToday === 'Active').length;
    const dormantCount = metrics?.inactiveSalons ?? Math.max(0, retainedStudios - activeCount);
    const slices = [
      { label: 'Active Studios', count: activeCount, color: '#121214' },
      { label: 'Inactive Studios', count: dormantCount, color: '#d4d4d8' },
      { label: 'Deleted Accounts', count: 0, color: '#e8276b' },
    ];
    return { totalDeleted, retainedStudios, slices };
  }, [deletedUsers, metrics, shops]);

  const monthlySubSeries = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const totalSubRev = metrics?.revenueOnSubscription ?? 0;
    const paidShops = shops.filter((s) => s.plan === 'Pro Plan');
    const perShop = paidShops.length > 0 ? Math.round(totalSubRev / paidShops.length) : 0;

    const map = new Map<string, { sortKey: string; label: string; revenue: number; paidCount: number }>();

    // Seed trailing 6 calendar months so the Line Chart always displays a continuous multi-month trend line
    const now = new Date();
    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const sortKey = `${y}-${String(m + 1).padStart(2, '0')}`;
      const label = `${monthNames[m]} ${y}`;
      map.set(sortKey, { sortKey, label, revenue: 0, paidCount: 0 });
    }

    for (const s of paidShops) {
      const iso = (s.registeredDateIso || new Date().toISOString()).slice(0, 10);
      const dt = new Date(`${iso}T00:00:00Z`);
      const year = isNaN(dt.getTime()) ? now.getUTCFullYear() : dt.getUTCFullYear();
      const monthIdx = isNaN(dt.getTime()) ? now.getUTCMonth() : dt.getUTCMonth();
      const sortKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
      const label = `${monthNames[monthIdx]} ${year}`;
      const cur = map.get(sortKey) || { sortKey, label, revenue: 0, paidCount: 0 };
      cur.revenue += perShop;
      cur.paidCount += 1;
      map.set(sortKey, cur);
    }

    return Array.from(map.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [metrics, shops]);

  const currentMonthSubRevenue = monthlySubSeries[monthlySubSeries.length - 1]?.revenue ?? 0;
  const monthlyShortfall = Math.max(0, monthlyTarget - currentMonthSubRevenue);
  const attainmentPct =
    monthlyTarget > 0 ? Math.min(100, Math.round((currentMonthSubRevenue / monthlyTarget) * 100)) : 0;

  // ---------------------------------------------------------------------------
  // 5. TOP EXPORT ACTION FOR ACTIVE SLIDE
  // ---------------------------------------------------------------------------
  const handleExportActiveSlide = (format: 'excel' | 'pdf') => {
    setTopExportOpen(false);
    const today = new Date().toISOString().slice(0, 10);
    let title = 'Founder Dashboard Report';
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];

    if (activeSlide === 'all-time-sales') {
      title = 'All-Time Sales Report';
      headers = ['Period', 'Bills', 'Revenue (INR)', 'Avg Bill (INR)', 'Paid', 'Pending', 'Top Studio'];
      rows = allTimeSalesRows.map((r) => [
        r.period,
        r.bills,
        r.revenue,
        r.avgBill,
        r.paidCount,
        r.pendingCount,
        r.topStudio,
      ]);
    } else if (activeSlide === 'daily-sales') {
      title = 'Daily Sales Report';
      headers = ['Date', 'Bills', 'Revenue (INR)', 'Avg Bill (INR)', 'Paid', 'Pending', 'Top Studio'];
      rows = dailySalesRows.map((d) => [
        d.date,
        d.bills,
        d.revenue,
        d.avgBill,
        d.paidCount,
        d.pendingCount,
        d.topStudio,
      ]);
    } else if (activeSlide === 'studios') {
      title = 'Studios Performance Report';
      headers = ['Studio', 'Location', 'Bills', 'Revenue (INR)', 'Avg Bill (INR)', 'Share (%)'];
      rows = studioRows.map((s) => [s.studio, s.location, s.bills, s.revenue, s.avgBill, s.sharePct]);
    } else if (activeSlide === 'sales') {
      title = 'Sales & Account Deletions Report';
      headers = ['Category', 'Count / Revenue', 'Share'];
      rows = [
        ...dailyBarSeries.map((d) => [
          `Sales (${d.shortDate})`,
          `INR ${d.revenue.toLocaleString('en-IN')} (${d.bills} bills)`,
          'Daily Bar',
        ]),
        ...deletionsPieData.slices.map((sl) => [
          `Pie: ${sl.label}`,
          sl.count,
          `${deletionsPieData.retainedStudios > 0 ? Math.round((sl.count / Math.max(1, deletionsPieData.slices.reduce((a, b) => a + b.count, 0))) * 100) : 0}%`,
        ]),
      ];
    } else {
      title = 'Monthly Subscription Revenue & Shortfall';
      headers = ['Month', 'Paid Studios', 'Collected (INR)', 'Monthly Target (INR)', 'Shortfall (INR)'];
      rows = monthlySubSeries.map((m) => [
        m.label,
        m.paidCount,
        m.revenue,
        monthlyTarget,
        Math.max(0, monthlyTarget - m.revenue),
      ]);
    }

    if (rows.length === 0) {
      rows = [['No records in AWS RDS for this selection', '', '']];
    }

    const fileBase = `shilpi-${activeSlide}-${today}`;
    if (format === 'excel') {
      downloadExcelReport(fileBase, headers, rows);
    } else {
      downloadPdfReport(fileBase, `Shilpi - ${title}`, 'Live AWS RDS Snapshot', headers, rows);
    }
  };

  const activeStudiosDerived = shops.filter((s) => s.activityToday === 'Active').length;
  const proStudiosDerived = shops.filter((s) => s.plan === 'Pro Plan').length;
  const freeStudiosDerived = shops.filter((s) => s.plan !== 'Pro Plan').length;

  // 7 KPI BOXES ON ONE LINE (REAL DATA IMMEDIATELY FROM METRICS OR DERIVED SNAPSHOT)
  // ---------------------------------------------------------------------------
  const kpiCards = [
    {
      label: 'Subscription Revenue',
      value: `₹${(metrics ? metrics.revenueOnSubscription : proStudiosDerived * 4999).toLocaleString('en-IN')}`,
      sub: 'Recurring SaaS MRR',
      icon: IndianRupee,
      highlight: true,
    },
    {
      label: 'Paid Subscriptions',
      value: (metrics ? metrics.subscribers : proStudiosDerived).toLocaleString(),
      sub: 'Pro tier studios',
      icon: Crown,
      highlight: false,
    },
    {
      label: 'Free Quota Studios',
      value: (metrics ? metrics.freePlanUsers : freeStudiosDerived).toLocaleString(),
      sub: '100-bill free tier',
      icon: Sparkles,
      highlight: false,
    },
    {
      label: 'Total Resources',
      value: (metrics ? metrics.totalSalons : shops.length).toLocaleString(),
      sub: 'All registered studios',
      icon: Building2,
      highlight: false,
    },
    {
      label: 'New Today',
      value: (metrics ? metrics.newToday : 0).toLocaleString(),
      sub: 'Joined today',
      icon: ArrowUpRight,
      highlight: false,
    },
    {
      label: 'Active Today',
      value: (metrics ? metrics.activeSalons : activeStudiosDerived).toLocaleString(),
      sub:
        (metrics ? metrics.totalSalons : shops.length) > 0
          ? `${Math.round(((metrics ? metrics.activeSalons : activeStudiosDerived) / Math.max(1, metrics ? metrics.totalSalons : shops.length)) * 100)}% of total`
          : 'Taking orders',
      icon: UserCheck,
      highlight: false,
    },
    {
      label: 'Inactive',
      value: (metrics ? metrics.inactiveSalons : Math.max(0, shops.length - activeStudiosDerived)).toLocaleString(),
      sub: 'Dormant 30+ days',
      icon: UserMinus,
      highlight: false,
    },
  ];

  // SVG coordinates for Monthly Subscription Revenue Line Chart
  const lineChartWidth = 760;
  const lineChartHeight = 200;
  const linePadX = 48;
  const linePadY = 28;
  const maxMonthY =
    Math.max(monthlyTarget, ...monthlySubSeries.map((m) => m.revenue), 1000) * 1.12;

  const linePoints = monthlySubSeries.map((m, i) => {
    const x =
      monthlySubSeries.length === 1
        ? lineChartWidth / 2
        : linePadX + (i / (monthlySubSeries.length - 1)) * (lineChartWidth - linePadX * 2);
    const y =
      lineChartHeight -
      linePadY -
      (m.revenue / Math.max(1, maxMonthY)) * (lineChartHeight - linePadY * 2);
    return { ...m, x, y };
  });

  const targetY =
    lineChartHeight -
    linePadY -
    (monthlyTarget / Math.max(1, maxMonthY)) * (lineChartHeight - linePadY * 2);

  const linePathD = linePoints.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPathD =
    linePoints.length > 0
      ? `${linePathD} L ${linePoints[linePoints.length - 1].x} ${lineChartHeight - linePadY} L ${linePoints[0].x} ${lineChartHeight - linePadY} Z`
      : '';

  return (
    <div ref={rootRef} className="space-y-4 pb-12">
      {/* ============================================================ */}
      {/* 1. CLEAN HEADER: TITLE + ADD USER / RESET PASSWORD           */}
      {/* ============================================================ */}
      <div className="founder-header bg-white rounded-2xl px-5 py-3.5 border border-black/[0.16] flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-[#121214] tracking-tight truncate">
            Founder Dashboard
          </h1>
          <p className="text-xs text-[#52525b]">
            All-time sales performance and real-time operational ledgers
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap sm:flex-nowrap shrink-0">
          <button
            type="button"
            onClick={() => setShowAddUser(true)}
            className="h-9 px-3.5 rounded-xl bg-[#e8276b] hover:bg-[#c71957] active:scale-[0.98] text-white text-xs font-semibold transition-all flex items-center gap-1.5"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add User Account</span>
          </button>

          <button
            type="button"
            onClick={() => setShowResetPassword(true)}
            className="h-9 px-3.5 rounded-xl bg-white hover:bg-[#faf8f9] active:scale-[0.98] text-[#121214] border border-black/[0.2] hover:border-[#e8276b]/60 text-xs font-semibold transition-all flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#52525b]" />
            <span>Reset Password</span>
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 2. ALL 7 KPI BOXES ON ONE HORIZONTAL LINE                     */}
      {/* ============================================================ */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`founder-kpi-card rounded-2xl p-3.5 border flex flex-col justify-between min-w-0 transition-colors ${
                card.highlight
                  ? 'bg-[#121214] text-white border-[#121214]'
                  : 'bg-white text-[#121214] border-black/[0.16] hover:border-[#e8276b]'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5 mb-2">
                <span
                  className={`text-[11px] font-semibold leading-tight ${
                    card.highlight ? 'text-[#ff9db8]' : 'text-[#52525b]'
                  }`}
                >
                  {card.label}
                </span>
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                    card.highlight
                      ? 'bg-white/10 text-[#ff4f76] border-white/15'
                      : 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>

              <div>
                <div
                  className={`text-xl font-bold tabular-nums tracking-tight truncate ${
                    card.highlight ? 'text-white' : 'text-[#121214]'
                  }`}
                >
                  {loading && !metrics ? '—' : card.value}
                </div>
                <p
                  className={`text-[11px] mt-0.5 truncate ${
                    card.highlight ? 'text-[#a1a1aa]' : 'text-[#71717a]'
                  }`}
                >
                  {card.sub}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* ============================================================ */}
      {/* 3. PAGE TABS + EXPORT BUTTON DIRECTLY BELOW KPIs (NO SLIDER)  */}
      {/* ============================================================ */}
      <div className="bg-white rounded-2xl px-3.5 py-2.5 border border-black/[0.16] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {FOUNDER_SLIDES.map((slide) => {
            const isActive = activeSlide === slide.id;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveSlide(slide.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all active:scale-[0.98] ${
                  isActive
                    ? 'bg-[#121214] text-white border-[#121214]'
                    : 'bg-[#faf8f9] text-[#3f3f46] border-black/[0.12] hover:text-[#121214] hover:border-black/[0.28]'
                }`}
              >
                {slide.label}
              </button>
            );
          })}
        </div>

        {/* Export Dropdown Button */}
        <div ref={topExportRef} className="relative self-end sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setTopExportOpen((o) => !o)}
            aria-expanded={topExportOpen}
            className="h-8 px-3.5 rounded-xl bg-[#e8276b] hover:bg-[#c71957] active:scale-[0.98] text-white text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                topExportOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {topExportOpen && (
            <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-xl border border-black/[0.18] shadow-xl z-40 py-1.5">
              <div className="px-3 py-1 text-[10px] font-semibold text-[#52525b] border-b border-black/[0.12]">
                Export {FOUNDER_SLIDES[activeSlideIndex]?.label}
              </div>
              <button
                type="button"
                onClick={() => handleExportActiveSlide('excel')}
                className="w-full px-3 py-2 text-xs font-semibold text-[#121214] hover:bg-[#faf8f9] flex items-center gap-2.5 transition-colors"
              >
                <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                </span>
                <span>Excel (.csv)</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportActiveSlide('pdf')}
                className="w-full px-3 py-2 text-xs font-semibold text-[#121214] hover:bg-[#faf8f9] flex items-center gap-2.5 transition-colors"
              >
                <span className="w-6 h-6 rounded-lg bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25 flex items-center justify-center shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                </span>
                <span>PDF (.pdf)</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* 4. ACTIVE PAGE VIEWPORT                                      */}
      {/* ============================================================ */}
      <div ref={slidePanelRef}>

      {/* SLIDE 0 (DEFAULT): ALL-TIME SALES TABLE IDENTICAL TO DAILY SALES UI */}
      {activeSlide === 'all-time-sales' && (
        <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
          <div className="px-5 py-4 border-b border-black/[0.14] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#e8276b]" />
              <h2 className="text-sm sm:text-base font-bold text-[#121214]">All-Time Sales</h2>
            </div>
            <span className="text-xs font-semibold text-[#52525b] tabular-nums">
              {allTimeSalesRows.length > 0
                ? `${allTimeSalesRows[0].bills} total bills · ₹${allTimeSalesRows[0].revenue.toLocaleString('en-IN')}`
                : '0 total bills'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
                <tr>
                  <th className="py-3 px-5 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Bills</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Revenue</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Average Bill</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Paid / Pending</th>
                  <th className="py-3 px-5 whitespace-nowrap">Top Studio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.12] tabular-nums">
                {allTimeSalesRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-xs text-[#71717a]">
                      {loading ? 'Loading all-time sales from AWS RDS...' : 'No sales recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  allTimeSalesRows.map((row) => (
                    <tr
                      key={row.key}
                      className="hover:bg-[#faf8f9]/80 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-semibold text-[#121214] whitespace-nowrap">
                        {row.period}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#121214]">
                        {row.bills}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#121214]">
                        ₹{row.revenue.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#52525b]">
                        ₹{row.avgBill.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="font-semibold text-[#121214]">{row.paidCount} Paid</span>
                        <span className="text-[#71717a] mx-1.5">/</span>
                        <span
                          className={
                            row.pendingCount > 0
                              ? 'font-semibold text-[#e8276b]'
                              : 'text-[#71717a]'
                          }
                        >
                          {row.pendingCount} Pending
                        </span>
                      </td>
                      <td className="py-3.5 px-5 font-semibold text-[#121214]">
                        {row.topStudio}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SLIDE 1: DAILY SALES (NO VIEW COLUMN) */}
      {activeSlide === 'daily-sales' && (
        <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
          <div className="px-5 py-4 border-b border-black/[0.14] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#e8276b]" />
              <h2 className="text-sm sm:text-base font-bold text-[#121214]">Daily Sales</h2>
            </div>
            <span className="text-xs font-semibold text-[#52525b] tabular-nums">
              {dailySalesRows.length} active billing day{dailySalesRows.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
                <tr>
                  <th className="py-3 px-5 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Bills</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Revenue</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Average Bill</th>
                  <th className="py-3 px-4 text-center whitespace-nowrap">Paid / Pending</th>
                  <th className="py-3 px-5 whitespace-nowrap">Top Studio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.12] tabular-nums">
                {dailySalesRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-xs text-[#71717a]">
                      {loading ? 'Loading daily sales from AWS RDS...' : 'No daily sales recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  dailySalesRows.map((row) => (
                    <tr key={row.iso} className="hover:bg-[#faf8f9]/70 transition-colors">
                      <td className="py-3.5 px-5 font-semibold text-[#121214] whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#121214]">
                        {row.bills}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#121214]">
                        ₹{row.revenue.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#52525b]">
                        ₹{row.avgBill.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="font-semibold text-[#121214]">{row.paidCount} Paid</span>
                        <span className="text-[#71717a] mx-1.5">/</span>
                        <span
                          className={
                            row.pendingCount > 0
                              ? 'font-semibold text-[#e8276b]'
                              : 'text-[#71717a]'
                          }
                        >
                          {row.pendingCount} Pending
                        </span>
                      </td>
                      <td className="py-3.5 px-5 font-semibold text-[#121214]">
                        {row.topStudio}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SLIDE 2: STUDIOS (WITH VIEW STUDIO -> OVERVIEW) */}
      {activeSlide === 'studios' && (
        <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
          <div className="px-5 py-4 border-b border-black/[0.14] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#e8276b]" />
              <h2 className="text-sm sm:text-base font-bold text-[#121214]">Studios</h2>
            </div>
            <span className="text-xs font-semibold text-[#52525b] tabular-nums">
              {studioRows.length} registered studios
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
                <tr>
                  <th className="py-3 px-5 whitespace-nowrap">Studio</th>
                  <th className="py-3 px-4 whitespace-nowrap">Location</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Bills</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Revenue</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Average Bill</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Share</th>
                  <th className="py-3 px-5 text-right whitespace-nowrap">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.12] tabular-nums">
                {studioRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-xs text-[#71717a]">
                      {loading ? 'Loading studios from AWS RDS...' : 'No studios found.'}
                    </td>
                  </tr>
                ) : (
                  studioRows.map((s) => (
                    <tr key={s.id} className="hover:bg-[#faf8f9]/70 transition-colors">
                      <td className="py-3.5 px-5 font-semibold text-[#121214]">
                        {s.studio}
                      </td>
                      <td className="py-3.5 px-4 text-[#71717a]">
                        {s.location}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#121214]">
                        {s.bills}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#121214]">
                        ₹{s.revenue.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right text-[#52525b]">
                        ₹{s.avgBill.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-[#e8276b]">
                        {s.sharePct}%
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewStudio?.(s.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ffeef4] hover:bg-[#e8276b] text-[#e8276b] hover:text-white text-xs font-semibold transition-colors"
                        >
                          <span>View Studio</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SLIDE 3: SALES PAGE — (1) BAR CHART: SALES VS DATE & (2) PIE CHART: ACCOUNT DELETIONS */}
      {activeSlide === 'sales' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Chart 1: Sales vs Date Bar Chart */}
          <div className="bg-white rounded-2xl p-6 border border-black/[0.16] space-y-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#e8276b]" />
                  <h2 className="text-base font-bold text-[#121214]">Sales vs Date</h2>
                </div>
                <p className="text-xs text-[#71717a] mt-0.5">
                  Daily gross booking revenue across registered studios
                </p>
              </div>
              <span className="text-xs font-bold text-[#121214] bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.14] tabular-nums">
                Total: ₹{dailyBarSeries.reduce((sum, d) => sum + d.revenue, 0).toLocaleString('en-IN')}
              </span>
            </div>

            {dailyBarSeries.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs text-[#71717a] bg-[#faf8f9] rounded-xl border border-black/[0.12]">
                {loading ? 'Loading sales chart...' : 'No daily sales records in AWS RDS yet.'}
              </div>
            ) : (
              <div>
                <div className="flex items-end gap-2.5 h-56 px-2 border-b border-black/[0.18] pb-1">
                  {dailyBarSeries.map((d) => {
                    const pct = d.revenue > 0 ? Math.max(8, Math.round((d.revenue / maxBarRevenue) * 100)) : 2;
                    return (
                      <div
                        key={d.iso}
                        className="flex-1 flex flex-col items-center justify-end h-full min-w-0 group"
                        title={`${d.shortDate}: ₹${d.revenue.toLocaleString('en-IN')} (${d.bills} bills)`}
                      >
                        <span className="text-[10px] font-semibold text-[#52525b] tabular-nums mb-1 truncate max-w-full">
                          {d.revenue >= 1000 ? `₹${(d.revenue / 1000).toFixed(1)}k` : `₹${d.revenue}`}
                        </span>
                        <div
                          className="w-full max-w-[38px] rounded-t-xl bg-[#e8276b] group-hover:bg-[#c71957] transition-all"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between gap-2 px-2 mt-2.5 text-[10px] text-[#71717a] tabular-nums">
                  {dailyBarSeries.map((d) => (
                    <span key={d.iso} className="flex-1 text-center truncate">
                      {d.shortDate}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Chart 2: Account Deletions Pie Chart */}
          <div className="bg-white rounded-2xl p-6 border border-black/[0.16] space-y-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <div className="flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-[#e8276b]" />
                  <h2 className="text-base font-bold text-[#121214]">Account Deletions</h2>
                </div>
                <p className="text-xs text-[#71717a] mt-0.5">
                  Account retention vs deletion breakdown in AWS RDS
                </p>
              </div>
              <span className="text-xs font-bold text-[#e8276b] bg-[#ffeef4] px-3 py-1.5 rounded-xl border border-[#e8276b]/20 tabular-nums">
                Deleted: {deletionsPieData.totalDeleted}
              </span>
            </div>

            {(() => {
              const totalSliceCount = Math.max(
                1,
                deletionsPieData.slices.reduce((sum, s) => sum + s.count, 0)
              );
              const radius = 64;
              const circumference = 2 * Math.PI * radius;
              let cumulativePct = 0;

              return (
                <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
                  <div className="relative w-44 h-44 shrink-0">
                    <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90" role="img" aria-label="Account Deletions Pie Chart">
                      <circle cx="90" cy="90" r={radius} fill="none" stroke="#f4f4f5" strokeWidth="26" />
                      {deletionsPieData.slices.map((slice) => {
                        const pct = slice.count / totalSliceCount;
                        const dashArray = `${pct * circumference} ${circumference}`;
                        const dashOffset = -cumulativePct * circumference;
                        cumulativePct += pct;
                        return (
                          <circle
                            key={slice.label}
                            cx="90"
                            cy="90"
                            r={radius}
                            fill="none"
                            stroke={slice.color}
                            strokeWidth="26"
                            strokeDasharray={dashArray}
                            strokeDashoffset={dashOffset}
                          />
                        );
                      })}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                      <span className="text-2xl font-bold text-[#121214] tabular-nums leading-none">
                        {deletionsPieData.totalDeleted}
                      </span>
                      <span className="text-[11px] font-medium text-[#71717a] mt-1">
                        Deletions
                      </span>
                    </div>
                  </div>

                  <div className="w-full sm:w-auto space-y-2.5 flex-1 max-w-xs">
                    {deletionsPieData.slices.map((slice) => {
                      const pctLabel =
                        totalSliceCount > 0 ? ((slice.count / totalSliceCount) * 100).toFixed(1) : '0.0';
                      return (
                        <div
                          key={slice.label}
                          className="flex items-center justify-between gap-4 p-2.5 rounded-xl bg-[#faf8f9] border border-black/[0.16] text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3 h-3 rounded-sm shrink-0"
                              style={{ backgroundColor: slice.color }}
                            />
                            <span className="font-semibold text-[#121214] truncate">{slice.label}</span>
                          </div>
                          <div className="font-bold text-[#121214] tabular-nums whitespace-nowrap">
                            {slice.count} <span className="text-[#71717a] font-normal">({pctLabel}%)</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* SLIDE 5: MONTHLY SUBSCRIPTION REVENUE LINE CHART + SHORTFALL */}
      {activeSlide === 'revenue' && (
        <div className="bg-white rounded-2xl p-6 border border-black/[0.16] space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#e8276b]" />
                <h2 className="text-base font-bold text-[#121214]">
                  Monthly Subscription Revenue
                </h2>
              </div>
              <p className="text-xs text-[#71717a] mt-0.5">
                6-month subscription revenue line vs monthly target benchmark
              </p>
            </div>

            <div className="flex items-center gap-2.5 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.14] text-xs">
              <span className="text-[#52525b] font-medium whitespace-nowrap">Monthly Target</span>
              <input
                type="range"
                min={10000}
                max={250000}
                step={5000}
                value={monthlyTarget}
                onChange={(e) => setMonthlyTarget(Number(e.target.value))}
                aria-label="Monthly subscription revenue target slider"
                className="w-28 accent-[#e8276b] cursor-pointer"
              />
              <span className="font-semibold text-[#121214] tabular-nums">
                ₹{monthlyTarget.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* SVG Line Chart */}
          <div className="relative bg-[#faf8f9]/70 rounded-xl p-4 border border-black/[0.14]">
            <svg
              viewBox={`0 0 ${lineChartWidth} ${lineChartHeight}`}
              className="w-full h-56 overflow-visible"
              role="img"
              aria-label="Monthly Subscription Revenue Line Chart"
            >
              <defs>
                <linearGradient id="founderSubAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e8276b" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#e8276b" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const gy = lineChartHeight - linePadY - ratio * (lineChartHeight - linePadY * 2);
                const val = Math.round(ratio * maxMonthY);
                return (
                  <g key={ratio}>
                    <line
                      x1={linePadX}
                      y1={gy}
                      x2={lineChartWidth - linePadX}
                      y2={gy}
                      stroke="#121214"
                      strokeOpacity="0.1"
                    />
                    <text
                      x={linePadX - 8}
                      y={gy + 3}
                      textAnchor="end"
                      className="fill-[#71717a] text-[9px] font-medium tabular-nums"
                    >
                      ₹{val >= 1000 ? `${Math.round(val / 1000)}k` : val}
                    </text>
                  </g>
                );
              })}

              <line
                x1={linePadX}
                y1={targetY}
                x2={lineChartWidth - linePadX}
                y2={targetY}
                stroke="#121214"
                strokeOpacity="0.35"
                strokeDasharray="5 4"
                strokeWidth="1.3"
              />
              <text
                x={lineChartWidth - linePadX}
                y={Math.max(12, targetY - 6)}
                textAnchor="end"
                className="fill-[#52525b] text-[10px] font-semibold"
              >
                Target ₹{monthlyTarget.toLocaleString('en-IN')}
              </text>

              <line
                x1={linePadX}
                y1={lineChartHeight - linePadY}
                x2={lineChartWidth - linePadX}
                y2={lineChartHeight - linePadY}
                stroke="#121214"
                strokeOpacity="0.2"
              />

              {areaPathD && <path d={areaPathD} fill="url(#founderSubAreaGrad)" />}
              {linePathD && (
                <path
                  d={linePathD}
                  fill="none"
                  stroke="#e8276b"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {linePoints.map((pt, idx) => (
                <g
                  key={pt.sortKey}
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredMonthIdx === idx ? 5.5 : 4}
                    fill="#ffffff"
                    stroke="#e8276b"
                    strokeWidth="2.5"
                  />
                  <text
                    x={pt.x}
                    y={pt.y - 10}
                    textAnchor="middle"
                    className="fill-[#121214] text-[10px] font-semibold tabular-nums"
                  >
                    ₹{pt.revenue.toLocaleString('en-IN')}
                  </text>
                  <text
                    x={pt.x}
                    y={lineChartHeight - 6}
                    textAnchor="middle"
                    className="fill-[#71717a] text-[10px] font-medium"
                  >
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {/* Aligned Shortfall Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-[#faf8f9] border border-black/[0.14]">
              <div className="text-[11px] font-medium text-[#71717a]">Collected This Month</div>
              <div className="text-base font-bold text-[#121214] tabular-nums mt-0.5">
                ₹{currentMonthSubRevenue.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#faf8f9] border border-black/[0.14]">
              <div className="text-[11px] font-medium text-[#71717a]">Monthly Target</div>
              <div className="text-base font-bold text-[#121214] tabular-nums mt-0.5">
                ₹{monthlyTarget.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#ffeef4] border border-[#e8276b]/35">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-[#a50f45]">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Shortfall</span>
              </div>
              <div className="text-base font-bold text-[#a50f45] tabular-nums mt-0.5">
                ₹{monthlyShortfall.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#faf8f9] border border-black/[0.14]">
              <div className="text-[11px] font-medium text-[#71717a]">Target Attainment</div>
              <div className="flex items-center gap-2 mt-1">
                <div className="flex-1 h-2 bg-black/[0.12] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#e8276b] rounded-full transition-all"
                    style={{ width: `${attainmentPct}%` }}
                  />
                </div>
                <span className="text-xs font-bold text-[#121214] tabular-nums">
                  {attainmentPct}%
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* ============================================================ */}
      {/* 5. CONSOLE ACCESS ROSTER (PERSISTED ACCOUNTS IN AWS RDS)     */}
      {/* ============================================================ */}
      {(lastCreatedUserMsg || consoleUsers.length > 0) && (
        <div className="bg-white rounded-2xl p-5 border border-black/[0.16] space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#e8276b]" />
              <h3 className="text-sm font-bold text-[#121214]">Console Access Accounts</h3>
            </div>
            <span className="text-xs font-semibold text-[#52525b] tabular-nums">
              {consoleUsers.length} account{consoleUsers.length === 1 ? '' : 's'}
            </span>
          </div>

          {lastCreatedUserMsg && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-medium text-emerald-800">
              {lastCreatedUserMsg}
            </div>
          )}

          {consoleUsers.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Access Level</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.1]">
                  {consoleUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-[#faf8f9]">
                      <td className="py-2.5 pr-4 font-semibold text-[#121214]">{u.name}</td>
                      <td className="py-2.5 pr-4 text-[#71717a]">{u.email}</td>
                      <td className="py-2.5 pr-4 font-medium text-[#121214]">{u.role}</td>
                      <td className="py-2.5 pr-4 text-[#71717a]">{u.accessLevel}</td>
                      <td className="py-2.5 text-right">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            u.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {u.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* 6. MODALS                                                    */}
      {/* ============================================================ */}
      <AddUserModal
        isOpen={showAddUser}
        onClose={() => setShowAddUser(false)}
        onUserAdded={(user) => {
          if (user?.email) {
            setConsoleUsers((prev) => [user, ...prev.filter((x) => x.email !== user.email)]);
            setLastCreatedUserMsg(
              `${user.name || user.email} (${user.email}) saved to AWS RDS and ready to sign in.`
            );
          } else {
            loadRealData();
          }
        }}
      />
      <ResetPasswordModal
        isOpen={showResetPassword}
        onClose={() => setShowResetPassword(false)}
        defaultEmail={currentUser?.email || 'info@tecstellar.com'}
      />
    </div>
  );
};

export default FounderDashboardView;
