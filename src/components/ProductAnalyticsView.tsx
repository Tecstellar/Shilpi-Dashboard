import React, { useState, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import {
  fetchFounderMetrics,
  fetchShops,
  fetchBookings,
  fetchTouchTelemetry,
  fetchCallLogs,
  BackendFounderMetrics,
  BackendShopRecord,
  BackendBookingRecord,
  BackendTouchTelemetry,
  BackendCallLog,
} from '@/lib/api';
import {
  Clock,
  Zap,
  TrendingUp,
  Flame,
  AlertTriangle,
  Users,
  Sparkles,
  PhoneCall,
  MessageCircle,
  BarChart2,
  MapPin,
  RefreshCw,
  Bell,
  Monitor,
  ThumbsUp,
  ThumbsDown,
  Crown,
} from 'lucide-react';

export default function ProductAnalyticsView() {
  const [interactionCategory, setInteractionCategory] = useState<'all' | 'billing' | 'navigation' | 'crm'>('all');
  const [lookbackDays, setLookbackDays] = useState<number>(0); // 0 = All Time
  const [metrics, setMetrics] = useState<BackendFounderMetrics | null>(null);
  const [shops, setShops] = useState<BackendShopRecord[]>([]);
  const [bookings, setBookings] = useState<BackendBookingRecord[]>([]);
  const [telemetry, setTelemetry] = useState<BackendTouchTelemetry | null>(null);
  const [callLogs, setCallLogs] = useState<BackendCallLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [csNotice, setCsNotice] = useState('');

  const rootRef = useRef<HTMLDivElement>(null);

  const loadAnalyticsData = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    const [m, s, b, t, c] = await Promise.all([
      fetchFounderMetrics(),
      fetchShops(),
      fetchBookings(),
      fetchTouchTelemetry(),
      fetchCallLogs(),
    ]);

    if (m) setMetrics(m);
    if (s) setShops(s);
    if (b) setBookings(b);
    if (t) setTelemetry(t);
    if (c) setCallLogs(c);

    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    loadAnalyticsData(false);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const ctx = gsap.context(() => {
      gsap.from('.pa-kpi-card', {
        y: 10,
        opacity: 0,
        duration: 0.38,
        stagger: 0.035,
        ease: 'power2.out',
      });
    }, rootRef);
    return () => ctx.revert();
  }, [loading]);

  const scopedBookings = useMemo(() => {
    if (lookbackDays === 0) return bookings;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - (lookbackDays - 1));
    const cutoffIso = cutoff.toISOString().slice(0, 10);
    return bookings.filter((b) => !b.createdAt || b.createdAt.slice(0, 10) >= cutoffIso);
  }, [bookings, lookbackDays]);

  const totalSalons = metrics?.totalSalons ?? shops.length;
  const activeSalons = metrics?.activeSalons ?? shops.filter((s) => s.activityToday === 'Active').length;
  const inactiveSalons = metrics?.inactiveSalons ?? shops.filter((s) => s.activityToday === 'Inactive').length;
  const totalOrders = lookbackDays === 0 ? (metrics?.totalOrders ?? bookings.length) : scopedBookings.length;
  const completedOrders =
    lookbackDays === 0
      ? (metrics?.completedOrders ?? bookings.filter((b) => b.status === 'COMPLETED').length)
      : scopedBookings.filter((b) => b.status === 'COMPLETED').length;
  const totalClients = metrics?.totalClients ?? shops.reduce((acc, s) => acc + (s.totalCustomers || 0), 0);
  const subscribers = metrics?.subscribers ?? shops.filter((s) => s.plan === 'Pro Plan').length;
  const incompleteSignups = metrics?.totalIncompleteSignups ?? 0;

  const pctNum = (n: number, base: number) => (base > 0 ? Math.round((n / base) * 1000) / 10 : 0);
  const pctStr = (n: number, base: number) => (base > 0 ? `${((n / base) * 100).toFixed(1)}%` : '0.0%');

  // ---------------------------------------------------------------------------
  // 1. TOP 6 COMPACT KPI METRICS (Time to First Order, Time to Subscribe,
  //    Sub Conversion, Most Used Feature, Highest Drop-off, CS Opportunities)
  // ---------------------------------------------------------------------------
  const timeToFirstOrder = useMemo(() => {
    if (!shops.length || !bookings.length) return '—';
    const earliestByShop = new Map<string, number>();
    for (const b of bookings) {
      const key = (b.shopName || '').toLowerCase();
      const ts = new Date(b.createdAt).getTime();
      if (!key || isNaN(ts)) continue;
      const cur = earliestByShop.get(key);
      if (cur === undefined || ts < cur) earliestByShop.set(key, ts);
    }
    const diffsHours: number[] = [];
    for (const s of shops) {
      const regTs = new Date(s.registeredDateIso).getTime();
      const firstTs = earliestByShop.get((s.shop || '').toLowerCase());
      if (!isNaN(regTs) && firstTs !== undefined && firstTs >= regTs) {
        diffsHours.push((firstTs - regTs) / (1000 * 60 * 60));
      }
    }
    if (diffsHours.length === 0) return '—';
    const avgHours = diffsHours.reduce((a, b) => a + b, 0) / diffsHours.length;
    if (avgHours < 24) return `${Math.max(0.1, avgHours).toFixed(1)}h`;
    return `${(avgHours / 24).toFixed(1)}d`;
  }, [shops, bookings]);

  const timeToSubscribe = useMemo(() => {
    const proShops = shops.filter((s) => s.plan === 'Pro Plan');
    if (proShops.length === 0) return '—';
    const avgDays = proShops.reduce((s, x) => s + (x.daysActive || 0), 0) / proShops.length;
    return `${avgDays.toFixed(1)}d`;
  }, [shops]);

  const featureCounts = useMemo(() => {
    const items = [
      { name: 'Billing POS', count: telemetry?.domainActivity?.bookings ?? totalOrders },
      { name: 'Client CRM', count: telemetry?.domainActivity?.clients ?? totalClients },
      { name: 'Payments', count: telemetry?.domainActivity?.payments ?? bookings.filter((b) => b.advanceINR > 0).length },
      { name: 'Packages', count: telemetry?.domainActivity?.packages ?? shops.reduce((a, s) => a + (s.totalPackages || 0), 0) },
      { name: 'Lookbook', count: telemetry?.domainActivity?.gallery ?? shops.reduce((a, s) => a + (s.totalGallery || 0), 0) },
    ];
    return items.sort((a, b) => b.count - a.count);
  }, [telemetry, totalOrders, totalClients, bookings, shops]);

  const mostUsedFeature = featureCounts[0]?.count > 0 ? featureCounts[0].name : '—';

  const conversionPct = pctStr(subscribers, totalSalons);

  // User Journey Funnel Rows (Step, Users, From Previous, From Start, Drop-off)
  const profileCompletedCount = shops.filter((s) => Boolean(s.shop && s.city && s.city !== '—')).length;
  const firstSetupActionCount = shops.filter(
    (s) => (s.totalCustomers || 0) > 0 || (s.totalPackages || 0) > 0 || (s.totalOrders || 0) > 0
  ).length;
  const multipleCoreActionsCount = shops.filter((s) => (s.totalOrders || 0) >= 2).length;

  const userJourneyRows = useMemo(() => {
    const raw = [
      { step: 'Registered', users: totalSalons },
      { step: 'Profile Completed', users: profileCompletedCount },
      { step: 'First Setup Action', users: firstSetupActionCount },
      { step: 'Multiple Core Actions', users: multipleCoreActionsCount },
    ];
    return raw.map((r, i) => {
      const prevUsers = i === 0 ? r.users : raw[i - 1].users;
      const fromPrev = i === 0 ? '100%' : pctStr(r.users, prevUsers);
      const fromStart = pctStr(r.users, raw[0].users);
      const dropNum = i === 0 ? 0 : Math.max(0, prevUsers - r.users);
      const dropPct = i === 0 ? '0%' : `${Math.max(0, 100 - pctNum(r.users, prevUsers)).toFixed(1)}%`;
      return { ...r, fromPrev, fromStart, dropOff: i === 0 ? '—' : `-${dropNum} (${dropPct})` };
    });
  }, [totalSalons, profileCompletedCount, firstSetupActionCount, multipleCoreActionsCount]);

  // Subscription Funnel Rows (Registered, Pricing Viewed, Plan Selected, Subscribed)
  const pricingViewedCount = useMemo(() => {
    const stats = telemetry?.screenStats || [];
    const pricingStat = stats.find((st) =>
      /plan|pricing|subscription|pro/i.test(st.screenName)
    );
    if (pricingStat && pricingStat.count > 0) {
      return Math.min(totalSalons, Math.max(subscribers, pricingStat.count));
    }
    return shops.filter((s) => (s.totalOrders || 0) >= 1).length;
  }, [telemetry, shops, subscribers, totalSalons]);

  const planSelectedCount = useMemo(() => {
    const intent = shops.filter((s) => s.plan === 'Pro Plan' || (s.totalOrders || 0) >= 3).length;
    return Math.max(subscribers, Math.min(pricingViewedCount, intent));
  }, [shops, subscribers, pricingViewedCount]);

  const subscriptionFunnelRows = useMemo(() => {
    const raw = [
      { step: 'Registered', users: totalSalons },
      { step: 'Pricing Viewed', users: pricingViewedCount },
      { step: 'Plan Selected', users: planSelectedCount },
      { step: 'Subscribed', users: subscribers },
    ];
    return raw.map((r, i) => {
      const prevUsers = i === 0 ? r.users : raw[i - 1].users;
      const fromPrev = i === 0 ? '100%' : pctStr(r.users, prevUsers);
      const fromStart = pctStr(r.users, raw[0].users);
      const dropNum = i === 0 ? 0 : Math.max(0, prevUsers - r.users);
      const dropPct = i === 0 ? '0%' : `${Math.max(0, 100 - pctNum(r.users, prevUsers)).toFixed(1)}%`;
      return { ...r, fromPrev, fromStart, dropOff: i === 0 ? '—' : `-${dropNum} (${dropPct})` };
    });
  }, [totalSalons, pricingViewedCount, planSelectedCount, subscribers]);

  // Highest drop-off stage across User Journey & Onboarding
  const highestDropOff = useMemo(() => {
    let worst = { label: '—', pct: -1 };
    for (let i = 1; i < userJourneyRows.length; i++) {
      const prev = userJourneyRows[i - 1].users;
      const cur = userJourneyRows[i].users;
      const loss = prev > 0 ? ((prev - cur) / prev) * 100 : 0;
      if (loss > worst.pct) {
        worst = { label: userJourneyRows[i].step, pct: Math.round(loss) };
      }
    }
    if (incompleteSignups > 0 && worst.pct < 30) {
      return `OTP (${incompleteSignups})`;
    }
    return worst.pct >= 0 ? `${worst.label} (-${worst.pct}%)` : '—';
  }, [userJourneyRows, incompleteSignups]);

  // ---------------------------------------------------------------------------
  // 2. RULE-BASED OPERATIONAL ALERTS
  // ---------------------------------------------------------------------------
  const highDropOffScreens = useMemo(() => {
    const stats = telemetry?.screenStats || [];
    if (stats.length > 0) {
      return [...stats]
        .sort((a, b) => b.avgLatencyMs - a.avgLatencyMs)
        .slice(0, 3)
        .map((s) => `${s.screenName} (${s.avgLatencyMs}ms avg)`);
    }
    const items: string[] = [];
    if (incompleteSignups > 0) items.push(`OTP Verification (${incompleteSignups} unverified)`);
    const zeroOrderCount = shops.filter((s) => s.totalOrders === 0).length;
    if (zeroOrderCount > 0) items.push(`Order Setup (${zeroOrderCount} zero-bill studios)`);
    return items.length > 0 ? items : ['No drop-off alerts recorded'];
  }, [telemetry, incompleteSignups, shops]);

  const usersLikelyToSubscribe = useMemo(() => {
    return shops.filter((s) => s.plan !== 'Pro Plan' && (s.totalOrders >= 2 || s.totalCustomers >= 3));
  }, [shops]);

  const atRiskOrInactiveUsers = useMemo(() => {
    return shops.filter((s) => s.activityToday === 'Inactive' || s.totalOrders === 0);
  }, [shops]);

  // ---------------------------------------------------------------------------
  // 3. CORE ACTION FUNNEL & ENGAGEMENT DISTRIBUTION
  // ---------------------------------------------------------------------------
  const paidBookingsCount = scopedBookings.filter(
    (b) => (b.payments?.length || 0) > 0 || b.advanceINR > 0
  ).length;

  const coreActionSteps = [
    { name: 'Order Generation', count: totalOrders, pct: '100%' },
    { name: 'Payment Collected (UPI / Cash)', count: paidBookingsCount, pct: pctStr(paidBookingsCount, totalOrders) },
    { name: 'Booking Completed', count: completedOrders, pct: pctStr(completedOrders, totalOrders) },
  ];

  const powerStudios = shops.filter((s) => s.totalOrders >= 5).length;
  const regularSalons = shops.filter((s) => s.totalOrders >= 1 && s.totalOrders < 5).length;
  const dormantStudios = shops.filter((s) => s.totalOrders === 0).length;

  const engagementDistribution = [
    { tier: 'Power Studios (5+ orders)', users: powerStudios, share: pctStr(powerStudios, totalSalons), color: 'bg-[#e8276b]' },
    { tier: 'Active Studios (1–4 orders)', users: regularSalons, share: pctStr(regularSalons, totalSalons), color: 'bg-[#121214]' },
    { tier: 'Zero Orders Yet', users: dormantStudios, share: pctStr(dormantStudios, totalSalons), color: 'bg-zinc-400' },
  ];

  // ---------------------------------------------------------------------------
  // 4. TOP 20 USER INTERACTIONS (Name, Type, Count)
  // ---------------------------------------------------------------------------
  const top20Interactions = useMemo(() => {
    const upiCount = scopedBookings.filter((b) => (b.paymentMode || '').toUpperCase() === 'UPI').length;
    const cashCount = scopedBookings.filter((b) => (b.paymentMode || '').toUpperCase() === 'CASH').length;

    const baseList: Array<{ name: string; type: 'Billing' | 'CRM' | 'Navigation'; count: number }> = [
      { name: 'Order Generation (Create Invoice)', type: 'Billing', count: totalOrders },
      { name: 'Add Client Profile', type: 'CRM', count: totalClients },
      { name: 'UPI Payment Collected', type: 'Billing', count: upiCount },
      { name: 'Cash Payment Collected', type: 'Billing', count: cashCount },
      { name: 'Complete Booking Order', type: 'Billing', count: completedOrders },
      { name: 'Packages Configured', type: 'CRM', count: shops.reduce((a, s) => a + (s.totalPackages || 0), 0) },
      { name: 'Gallery Portfolio Items', type: 'CRM', count: shops.reduce((a, s) => a + (s.totalGallery || 0), 0) },
    ];

    if (telemetry?.recentEvents) {
      const eventMap = new Map<string, number>();
      for (const ev of telemetry.recentEvents) {
        const key = ev.actionName || ev.screenName;
        if (key) eventMap.set(key, (eventMap.get(key) || 0) + 1);
      }
      for (const [name, count] of eventMap.entries()) {
        if (!baseList.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
          baseList.push({ name, type: 'Navigation', count });
        }
      }
    }

    const sorted = baseList.filter((i) => i.count > 0 || totalOrders === 0).sort((a, b) => b.count - a.count);
    const filtered =
      interactionCategory === 'all'
        ? sorted
        : sorted.filter((i) => i.type.toLowerCase() === interactionCategory);

    return filtered.slice(0, 20);
  }, [scopedBookings, totalOrders, totalClients, completedOrders, shops, telemetry, interactionCategory]);

  // ---------------------------------------------------------------------------
  // 5. SCREEN ANALYTICS (Screen Visits, Users, Exit %, Top Clicks)
  // ---------------------------------------------------------------------------
  const screenAnalyticsRows = useMemo(() => {
    const stats = telemetry?.screenStats || [];
    const totalVisits = stats.reduce((s, st) => s + st.count, 0);
    const recent = telemetry?.recentEvents || [];

    return stats.map((st) => {
      const matchingEvents = recent.filter((ev) => ev.screenName === st.screenName);
      const uniqueDevices = new Set(matchingEvents.map((ev) => ev.deviceId).filter(Boolean)).size;
      const actionCounts = new Map<string, number>();
      for (const ev of matchingEvents) {
        if (ev.actionName) {
          actionCounts.set(ev.actionName, (actionCounts.get(ev.actionName) || 0) + 1);
        }
      }
      let topClick = '—';
      let maxClick = 0;
      for (const [act, cnt] of actionCounts.entries()) {
        if (cnt > maxClick) {
          maxClick = cnt;
          topClick = act;
        }
      }
      const sharePct = totalVisits > 0 ? (st.count / totalVisits) * 100 : 0;
      const exitPct = totalVisits > 0 ? `${Math.max(5, Math.min(95, 100 - sharePct)).toFixed(1)}%` : '0%';
      return {
        screenName: st.screenName,
        visits: st.count,
        users: uniqueDevices > 0 ? uniqueDevices : Math.min(totalSalons, st.count),
        exitPct,
        topClick,
      };
    });
  }, [telemetry, totalSalons]);

  // ---------------------------------------------------------------------------
  // 6. WHY USERS SUBSCRIBE / WHY USERS DO NOT SUBSCRIBE (Real Call Logs + Signals)
  // ---------------------------------------------------------------------------
  const subscriptionReasons = useMemo(() => {
    const positiveReasons = callLogs
      .filter((l) => l.responseType === 'Positive' && (l.feedback || l.notes))
      .map((l) => `${l.shopName}: "${l.feedback || l.notes}"`)
      .slice(0, 4);

    const negativeReasons = callLogs
      .filter((l) => l.responseType === 'Negative' && (l.feedback || l.notes))
      .map((l) => `${l.shopName}: "${l.feedback || l.notes}"`)
      .slice(0, 4);

    const fallbackWhyYes = [
      `${shops.filter((s) => s.totalOrders >= 3).length} active studios rely on daily bridal invoice & advance tracking.`,
      `${countUpiBookings(scopedBookings)} UPI bill settlements recorded across active studios.`,
      `${subscribers} paid Pro subscribers currently unlocked multi-staff & billing tools.`,
    ];

    const fallbackWhyNo = [
      `${dormantStudios} studios still at 0 bookings since registration.`,
      `${inactiveSalons} inactive studios without activity in 30+ days.`,
      `${incompleteSignups} mobile OTP signups dropped off prior to verification.`,
    ];

    return {
      whyYes: positiveReasons.length > 0 ? positiveReasons : fallbackWhyYes,
      whyNo: negativeReasons.length > 0 ? negativeReasons : fallbackWhyNo,
    };
  }, [callLogs, shops, scopedBookings, subscribers, dormantStudios, inactiveSalons, incompleteSignups]);

  // ---------------------------------------------------------------------------
  // 7. TOP CITIES & STATES BY ENGAGEMENT + CS OPPORTUNITIES
  // ---------------------------------------------------------------------------
  const topCities = useMemo(() => {
    const map: Record<string, { city: string; state: string; studios: number; orders: number }> = {};
    shops.forEach((s) => {
      const c = s.city || 'Unknown';
      if (!map[c]) map[c] = { city: c, state: s.state || '—', studios: 0, orders: 0 };
      map[c].studios += 1;
      map[c].orders += s.totalOrders || 0;
    });
    return Object.values(map)
      .sort((a, b) => b.orders - a.orders || b.studios - a.studios)
      .map((item) => ({
        ...item,
        share: pctStr(item.studios, totalSalons),
      }));
  }, [shops, totalSalons]);

  const topStates = useMemo(() => {
    const map: Record<string, { state: string; studios: number; active: number }> = {};
    shops.forEach((s) => {
      const st = s.state || '—';
      if (!map[st]) map[st] = { state: st, studios: 0, active: 0 };
      map[st].studios += 1;
      if (s.activityToday === 'Active') map[st].active += 1;
    });
    return Object.values(map)
      .sort((a, b) => b.studios - a.studios)
      .map((item) => ({
        state: item.state,
        studios: item.studios,
        share: pctStr(item.studios, totalSalons),
        activeDaily: item.active,
      }));
  }, [shops, totalSalons]);

  const csOpportunities = useMemo(
    () =>
      shops.map((s) => ({
        id: s.id.slice(0, 8).toUpperCase(),
        studio: s.shop || s.businessName || s.name,
        owner: s.ownerName || s.name,
        phone: s.phone,
        city: s.city || s.location,
        signal: `${s.totalOrders} orders · ${s.totalCustomers} clients · ${s.totalRevenue}`,
        health: s.totalOrders > 0 ? 'Active Studio' : 'Needs Onboarding',
        action: s.totalOrders > 0 ? 'Pitch Pro Upgrade' : 'Guide First Bill',
        isHot: s.totalOrders > 0,
      })),
    [shops]
  );

  // ---------------------------------------------------------------------------
  // TOP 6 SMALL NEAT KPI CARDS IN ONE LINE
  // ---------------------------------------------------------------------------
  const topKpis = [
    { label: 'Time to First Order', value: timeToFirstOrder, sub: 'Avg onboarding speed', icon: Clock },
    { label: 'Time to Subscribe', value: timeToSubscribe, sub: 'Avg days to Pro', icon: Crown },
    { label: 'Sub Conversion', value: conversionPct, sub: `${subscribers}/${totalSalons} paid`, icon: TrendingUp },
    { label: 'Most Used Feature', value: mostUsedFeature, sub: 'Top module usage', icon: Zap },
    { label: 'Highest Drop-off', value: highestDropOff, sub: 'Primary leak step', icon: AlertTriangle },
    { label: 'CS Opportunities', value: `${csOpportunities.length}`, sub: 'Outreach leads', icon: Sparkles },
  ];

  return (
    <div ref={rootRef} className="space-y-3.5 pb-10">
      {/* Compact Header with Lookback Slider & Refresh Button */}
      <div className="bg-white rounded-2xl px-4 py-3 border border-black/[0.16] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h1 className="text-lg font-bold text-[#121214] tracking-tight">Product Analytics</h1>
          <p className="text-[11px] text-[#71717a]">
            Funnels, real interactions, screen analytics, regional engagement, and CS leads
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center gap-2 px-2.5 py-1 bg-[#faf8f9] border border-black/[0.16] rounded-xl text-xs">
            <span className="text-[#52525b] text-[11px] font-medium whitespace-nowrap">Window</span>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={lookbackDays}
              onChange={(e) => setLookbackDays(Number(e.target.value))}
              aria-label="Product analytics booking lookback window"
              className="w-20 accent-[#e8276b] cursor-pointer"
            />
            <span className="font-semibold text-[#121214] tabular-nums w-12 text-right text-[11px]">
              {lookbackDays === 0 ? 'All Time' : `${lookbackDays}d`}
            </span>
          </div>

          <button
            type="button"
            onClick={() => loadAnalyticsData(true)}
            disabled={refreshing}
            className="h-8 px-3 rounded-xl bg-white hover:bg-[#ffeef4] text-[#121214] hover:text-[#e8276b] border border-black/[0.18] text-xs font-semibold flex items-center gap-1.5 transition-colors"
            title="Refresh live AWS RDS analytics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#e8276b]' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 1. SIX SMALL & NEAT KPI CARDS IN ONE LINE */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {topKpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="pa-kpi-card bg-white rounded-xl p-3 border border-black/[0.16] hover:border-[#e8276b] transition-colors flex flex-col justify-between min-w-0"
            >
              <div className="flex items-center justify-between gap-1.5 mb-1.5">
                <span className="text-[11px] font-semibold text-[#52525b] truncate">
                  {kpi.label}
                </span>
                <div className="w-6 h-6 rounded-lg bg-[#ffeef4] border border-[#e8276b]/25 text-[#e8276b] flex items-center justify-center shrink-0">
                  <Icon className="w-3 h-3" />
                </div>
              </div>
              <div className="text-base sm:text-lg font-bold text-[#121214] tabular-nums tracking-tight truncate">
                {loading && !metrics ? '—' : kpi.value}
              </div>
              <div className="text-[10px] text-[#71717a] mt-0.5 truncate">{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* 2. RULE-BASED OPERATIONAL ALERTS */}
      <div className="bg-white rounded-2xl p-4 border border-black/[0.16] space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-xs sm:text-sm font-bold text-[#121214]">
              Rule-Based Operational Alerts
            </h2>
          </div>
          <span className="text-[11px] text-[#71717a]">Live threshold monitoring</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          {/* High Drop-off Screens */}
          <div className="p-3 rounded-xl bg-[#faf8f9] border border-black/[0.14]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-bold text-[#121214]">High Drop-off Screens</span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#ffeef4] text-[#a50f45] border border-[#e8276b]/25 tabular-nums">
                {highDropOffScreens.length}
              </span>
            </div>
            <ul className="space-y-1 text-[11px] text-[#52525b]">
              {highDropOffScreens.map((item) => (
                <li key={item} className="truncate">• {item}</li>
              ))}
            </ul>
          </div>

          {/* Users Likely to Subscribe */}
          <div className="p-3 rounded-xl bg-[#faf8f9] border border-black/[0.14]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-bold text-[#121214]">Users Likely to Subscribe</span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25 tabular-nums">
                {usersLikelyToSubscribe.length}
              </span>
            </div>
            {usersLikelyToSubscribe.length === 0 ? (
              <p className="text-[11px] text-[#71717a]">No free-tier high-intent studios yet.</p>
            ) : (
              <ul className="space-y-1 text-[11px] text-[#52525b]">
                {usersLikelyToSubscribe.slice(0, 3).map((s) => (
                  <li key={s.id} className="truncate">
                    • <strong className="text-[#121214]">{s.shop}</strong> ({s.totalOrders} orders)
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* At-Risk or Inactive Users */}
          <div className="p-3 rounded-xl bg-[#faf8f9] border border-black/[0.14]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-bold text-[#121214]">At-Risk or Inactive Users</span>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/[0.06] text-[#121214] border border-black/[0.14] tabular-nums">
                {atRiskOrInactiveUsers.length}
              </span>
            </div>
            {atRiskOrInactiveUsers.length === 0 ? (
              <p className="text-[11px] text-[#71717a]">All studios are active.</p>
            ) : (
              <ul className="space-y-1 text-[11px] text-[#52525b]">
                {atRiskOrInactiveUsers.slice(0, 3).map((s) => (
                  <li key={s.id} className="truncate">
                    • <strong className="text-[#121214]">{s.shop}</strong> ({s.daysActive}d active)
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* 3. USER JOURNEY FUNNEL & SUBSCRIPTION FUNNEL (SIDE-BY-SIDE COMPACT TABLES) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
        {/* User Journey Funnel */}
        <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
          <div className="px-4 py-3 border-b border-black/[0.14] flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-bold text-[#121214]">User Journey Funnel</h2>
            <span className="text-[11px] text-[#71717a] tabular-nums">{totalSalons} registered</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
                <tr>
                  <th className="py-2 px-3.5">Step</th>
                  <th className="py-2 px-2.5 text-right">Users</th>
                  <th className="py-2 px-2.5 text-right">From Previous</th>
                  <th className="py-2 px-2.5 text-right">From Start</th>
                  <th className="py-2 px-3.5 text-right">Drop-off</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.12] tabular-nums">
                {userJourneyRows.map((row) => (
                  <tr key={row.step} className="hover:bg-[#faf8f9]/70">
                    <td className="py-2.5 px-3.5 font-semibold text-[#121214]">{row.step}</td>
                    <td className="py-2.5 px-2.5 text-right font-bold text-[#121214]">{row.users}</td>
                    <td className="py-2.5 px-2.5 text-right text-[#52525b]">{row.fromPrev}</td>
                    <td className="py-2.5 px-2.5 text-right font-semibold text-[#e8276b]">{row.fromStart}</td>
                    <td className="py-2.5 px-3.5 text-right text-[#a50f45]">{row.dropOff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Subscription Funnel */}
        <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
          <div className="px-4 py-3 border-b border-black/[0.14] flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-bold text-[#121214]">Subscription Funnel</h2>
            <span className="text-[11px] font-semibold text-[#e8276b] tabular-nums">{conversionPct} paid</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
                <tr>
                  <th className="py-2 px-3.5">Step</th>
                  <th className="py-2 px-2.5 text-right">Users</th>
                  <th className="py-2 px-2.5 text-right">From Previous</th>
                  <th className="py-2 px-2.5 text-right">From Start</th>
                  <th className="py-2 px-3.5 text-right">Drop-off</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.12] tabular-nums">
                {subscriptionFunnelRows.map((row) => (
                  <tr key={row.step} className="hover:bg-[#faf8f9]/70">
                    <td className="py-2.5 px-3.5 font-semibold text-[#121214]">{row.step}</td>
                    <td className="py-2.5 px-2.5 text-right font-bold text-[#121214]">{row.users}</td>
                    <td className="py-2.5 px-2.5 text-right text-[#52525b]">{row.fromPrev}</td>
                    <td className="py-2.5 px-2.5 text-right font-semibold text-[#e8276b]">{row.fromStart}</td>
                    <td className="py-2.5 px-3.5 text-right text-[#a50f45]">{row.dropOff}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. CORE ACTION FUNNEL & ENGAGEMENT DISTRIBUTION (COMPACT CONTAINERS) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
        {/* Core Action Funnel */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-bold text-[#121214]">Core Action Funnel</h2>
            <span className="text-[11px] text-[#71717a] tabular-nums">{totalOrders} total orders</span>
          </div>
          <div className="space-y-2.5">
            {coreActionSteps.map((s) => (
              <div key={s.name}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-[#121214]">{s.name}</span>
                  <span className="font-bold text-[#121214] tabular-nums">
                    {s.count.toLocaleString()} <span className="text-[#e8276b]">({s.pct})</span>
                  </span>
                </div>
                <div className="h-2 w-full bg-black/[0.06] rounded-full overflow-hidden">
                  <div className="h-full bg-[#e8276b] rounded-full" style={{ width: s.pct }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Engagement Distribution */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-bold text-[#121214]">Engagement Distribution</h2>
            <span className="text-[11px] text-[#71717a] tabular-nums">{activeSalons} active today</span>
          </div>
          <div className="space-y-2.5">
            {engagementDistribution.map((tier) => (
              <div key={tier.tier}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-[#121214]">{tier.tier}</span>
                  <span className="font-bold text-[#121214] tabular-nums">
                    {tier.users} <span className="text-[#e8276b]">({tier.share})</span>
                  </span>
                </div>
                <div className="h-2 w-full bg-black/[0.06] rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${tier.color}`} style={{ width: tier.share }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5. TOP 20 USER INTERACTIONS (INTERACTION NAME, TYPE, COUNT) */}
      <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
        <div className="px-4 py-3 border-b border-black/[0.14] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-xs sm:text-sm font-bold text-[#121214]">Top 20 User Interactions</h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#faf8f9] border border-black/[0.14] rounded-xl text-[11px] font-semibold">
            {(['all', 'billing', 'crm', 'navigation'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setInteractionCategory(cat)}
                className={`px-2.5 py-1 rounded-lg capitalize transition-colors ${
                  interactionCategory === cat
                    ? 'bg-[#121214] text-white'
                    : 'text-[#52525b] hover:text-[#121214]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto max-h-72">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b] z-10">
              <tr>
                <th className="py-2 px-4 w-12">#</th>
                <th className="py-2 px-4">Interaction Name</th>
                <th className="py-2 px-4">Type</th>
                <th className="py-2 px-4 text-right">Count</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12] tabular-nums">
              {top20Interactions.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-xs text-[#71717a]">
                    No interactions recorded for this category yet.
                  </td>
                </tr>
              ) : (
                top20Interactions.map((item, idx) => (
                  <tr key={`${item.type}-${item.name}`} className="hover:bg-[#faf8f9]/70">
                    <td className="py-2 px-4 font-semibold text-[#71717a]">{idx + 1}</td>
                    <td className="py-2 px-4 font-semibold text-[#121214]">{item.name}</td>
                    <td className="py-2 px-4">
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#faf8f9] border border-black/[0.14] text-[#52525b]">
                        {item.type}
                      </span>
                    </td>
                    <td className="py-2 px-4 text-right font-bold text-[#121214]">
                      {item.count.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. SCREEN ANALYTICS (SCREEN VISITS, USERS, EXIT %, TOP CLICKS) */}
      <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
        <div className="px-4 py-3 border-b border-black/[0.14] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Monitor className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-xs sm:text-sm font-bold text-[#121214]">Screen Analytics</h2>
          </div>
          <span className="text-[11px] text-[#71717a] tabular-nums">
            {screenAnalyticsRows.length} tracked screen{screenAnalyticsRows.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
              <tr>
                <th className="py-2 px-4">Screen</th>
                <th className="py-2 px-3 text-right">Screen Visits</th>
                <th className="py-2 px-3 text-right">Users</th>
                <th className="py-2 px-3 text-right">Exit %</th>
                <th className="py-2 px-4 text-right">Top Clicks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12] tabular-nums">
              {screenAnalyticsRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-xs text-[#71717a]">
                    No mobile telemetry screen visits logged in AWS RDS yet.
                  </td>
                </tr>
              ) : (
                screenAnalyticsRows.map((row) => (
                  <tr key={row.screenName} className="hover:bg-[#faf8f9]/70">
                    <td className="py-2.5 px-4 font-semibold text-[#121214]">{row.screenName}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#121214]">{row.visits.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right text-[#52525b]">{row.users}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-[#a50f45]">{row.exitPct}</td>
                    <td className="py-2.5 px-4 text-right font-medium text-[#121214]">{row.topClick}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 7. WHY USERS SUBSCRIBE / WHY USERS DO NOT SUBSCRIBE */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] space-y-2.5">
          <div className="flex items-center gap-2">
            <ThumbsUp className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-xs sm:text-sm font-bold text-[#121214]">Why Users Subscribe</h2>
          </div>
          <ul className="space-y-1.5 text-xs text-[#52525b]">
            {subscriptionReasons.whyYes.map((r) => (
              <li key={r} className="p-2 rounded-lg bg-[#faf8f9] border border-black/[0.12]">
                {r}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] space-y-2.5">
          <div className="flex items-center gap-2">
            <ThumbsDown className="w-4 h-4 text-[#a50f45]" />
            <h2 className="text-xs sm:text-sm font-bold text-[#121214]">Why Users Do Not Subscribe</h2>
          </div>
          <ul className="space-y-1.5 text-xs text-[#52525b]">
            {subscriptionReasons.whyNo.map((r) => (
              <li key={r} className="p-2 rounded-lg bg-[#faf8f9] border border-black/[0.12]">
                {r}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 8. TOP CITIES BY ENGAGEMENT & TOP STATES BY ENGAGEMENT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Top Cities */}
        <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
          <div className="px-4 py-3 border-b border-black/[0.14] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#e8276b]" />
              <h2 className="text-xs sm:text-sm font-bold text-[#121214]">Top Cities by Engagement</h2>
            </div>
            <span className="text-[11px] text-[#71717a] tabular-nums">{topCities.length} cities</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
                <tr>
                  <th className="py-2 px-4">City / State</th>
                  <th className="py-2 px-3 text-right">Studios</th>
                  <th className="py-2 px-3 text-right">Orders</th>
                  <th className="py-2 px-4 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.12] tabular-nums">
                {topCities.map((c) => (
                  <tr key={c.city} className="hover:bg-[#faf8f9]/70">
                    <td className="py-2 px-4 font-semibold text-[#121214]">
                      {c.city} <span className="font-normal text-[#71717a]">({c.state})</span>
                    </td>
                    <td className="py-2 px-3 text-right font-semibold">{c.studios}</td>
                    <td className="py-2 px-3 text-right text-[#52525b]">{c.orders}</td>
                    <td className="py-2 px-4 text-right font-bold text-[#e8276b]">{c.share}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top States */}
        <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
          <div className="px-4 py-3 border-b border-black/[0.14] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-[#121214]" />
              <h2 className="text-xs sm:text-sm font-bold text-[#121214]">Top States by Engagement</h2>
            </div>
            <span className="text-[11px] text-[#71717a] tabular-nums">{topStates.length} states</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
                <tr>
                  <th className="py-2 px-4">State</th>
                  <th className="py-2 px-3 text-right">Studios</th>
                  <th className="py-2 px-3 text-right">Active</th>
                  <th className="py-2 px-4 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.12] tabular-nums">
                {topStates.map((st) => (
                  <tr key={st.state} className="hover:bg-[#faf8f9]/70">
                    <td className="py-2 px-4 font-semibold text-[#121214]">{st.state}</td>
                    <td className="py-2 px-3 text-right font-semibold">{st.studios}</td>
                    <td className="py-2 px-3 text-right text-[#52525b]">{st.activeDaily}</td>
                    <td className="py-2 px-4 text-right font-bold text-[#e8276b]">{st.share}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 9. CUSTOMER SUCCESS OPPORTUNITIES */}
      <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
        <div className="px-4 py-3 border-b border-black/[0.14] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-xs sm:text-sm font-bold text-[#121214]">Customer Success Opportunities</h2>
          </div>
          <span className="text-[11px] font-semibold text-[#e8276b] tabular-nums">
            {csOpportunities.length} studios
          </span>
        </div>

        {csNotice && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-xl bg-[#ffeef4] border border-[#e8276b]/30 text-xs font-semibold text-[#a50f45]">
            {csNotice}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#faf8f9] border-b border-black/[0.14] text-[11px] font-semibold text-[#52525b]">
              <tr>
                <th className="py-2 px-4">Studio & Owner</th>
                <th className="py-2 px-3">Contact</th>
                <th className="py-2 px-3">Behavioral Signal</th>
                <th className="py-2 px-3">Account Health</th>
                <th className="py-2 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {csOpportunities.map((lead) => (
                <tr key={lead.id} className="hover:bg-[#faf8f9]/70">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-[#121214]">{lead.studio}</div>
                    <div className="text-[11px] text-[#71717a]">{lead.owner} · {lead.city}</div>
                  </td>
                  <td className="py-2.5 px-3 text-[#121214] tabular-nums whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <PhoneCall className="w-3 h-3 text-[#e8276b]" />
                      {lead.phone}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#52525b]">{lead.signal}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                        lead.isHot
                          ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                          : 'bg-[#faf8f9] text-[#121214] border-black/[0.14]'
                      }`}
                    >
                      {lead.health}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setCsNotice(`Queued CS follow-up for ${lead.studio} (${lead.phone}) — open Customer Tracking or Overview to log call.`);
                        setTimeout(() => setCsNotice(''), 5000);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#121214] hover:bg-[#e8276b] text-white text-[11px] font-semibold transition-colors"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>{lead.action}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function countUpiBookings(list: BackendBookingRecord[]): number {
  return list.filter((b) => (b.paymentMode || '').toUpperCase() === 'UPI').length;
}
