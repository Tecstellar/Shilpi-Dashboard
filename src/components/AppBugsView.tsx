import React, { useState, useMemo, useEffect } from 'react';
import {
  fetchShops,
  fetchAppBugs,
  updateAppBugStatus,
  BackendAppBug,
  BackendShopRecord,
} from '@/lib/api';
import {
  Bug,
  HeartPulse,
  AlertCircle,
  CheckCircle2,
  PhoneCall,
  Search,
  Building2,
  ShieldCheck,
} from 'lucide-react';

export type ShopVitality = 'Thriving' | 'Stable' | 'Needs Attention' | 'Critical';

export interface ShopHealthRecord {
  id: string;
  shopName: string;
  category: string;
  city: string;
  healthScore: number;
  vitality: ShopVitality;
  ordersCount: number;
  customersCount: number;
  ownerName: string;
  ownerPhone: string;
  lastActive: string;
  reportedBug?: string;
}

export const AppBugsView: React.FC = () => {
  const [records, setRecords] = useState<ShopHealthRecord[]>([]);
  const [bugs, setBugs] = useState<BackendAppBug[]>([]);
  const [selectedVitality, setSelectedVitality] = useState<'All' | ShopVitality>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionNotice, setActionNotice] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchShops(), fetchAppBugs()]).then(([backendShops, backendBugs]) => {
      const bugList = backendBugs || [];
      setBugs(bugList);

      const openBugsByShop = new Map<string, BackendAppBug>();
      bugList
        .filter((b) => b.status !== 'Resolved' && b.beauticianId)
        .forEach((b) => {
          if (b.beauticianId && !openBugsByShop.has(b.beauticianId)) {
            openBugsByShop.set(b.beauticianId, b);
          }
        });

      const mapped: ShopHealthRecord[] = (backendShops || []).map((s: BackendShopRecord) => {
        const bookings = s.totalBookings ?? s.totalOrders ?? 0;
        const openBug = openBugsByShop.get(s.id);
        const baseScore = bookings >= 5 ? 95 : bookings >= 1 ? 82 : 65;
        const score = Math.max(20, openBug ? baseScore - 25 : baseScore);
        const vit: ShopVitality = openBug
          ? openBug.severity === 'critical'
            ? 'Critical'
            : 'Needs Attention'
          : score >= 90
          ? 'Thriving'
          : score >= 80
          ? 'Stable'
          : 'Needs Attention';

        return {
          id: s.id,
          shopName: s.businessName || s.ownerName || s.shop || 'Shilpi Studio',
          category: 'Bridal & Beauty Studio',
          city: s.city || '—',
          healthScore: score,
          vitality: vit,
          ordersCount: bookings,
          customersCount: s.totalClients ?? s.totalCustomers ?? 0,
          ownerName: s.ownerName || s.name || 'Owner',
          ownerPhone: s.phone,
          lastActive: s.lastActiveIso
            ? new Date(s.lastActiveIso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
            : s.registeredDate,
          reportedBug: openBug?.errorMessage,
        };
      });

      setRecords(mapped);
      setLoading(false);
    });
  }, []);

  const openBugsCount = useMemo(
    () => bugs.filter((b) => b.status !== 'Resolved').length,
    [bugs]
  );

  const criticalBugsCount = useMemo(
    () => bugs.filter((b) => b.status !== 'Resolved' && b.severity === 'critical').length,
    [bugs]
  );

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      if (selectedVitality !== 'All' && rec.vitality !== selectedVitality) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesShop = rec.shopName.toLowerCase().includes(q);
        const matchesOwner = rec.ownerName.toLowerCase().includes(q);
        const matchesPhone = rec.ownerPhone.includes(q);
        const matchesCity = rec.city.toLowerCase().includes(q);
        const matchesBug = rec.reportedBug?.toLowerCase().includes(q);
        if (!matchesShop && !matchesOwner && !matchesPhone && !matchesCity && !matchesBug) {
          return false;
        }
      }
      return true;
    });
  }, [records, selectedVitality, searchQuery]);

  const kpis = useMemo(() => {
    const totalShops = records.length;
    const thrivingAndActive = records.filter(
      (r) => r.vitality === 'Thriving' || r.vitality === 'Stable'
    ).length;
    const needsAttention = records.filter(
      (r) => r.vitality === 'Needs Attention' || r.vitality === 'Critical'
    ).length;
    const avgScore =
      records.length > 0
        ? (records.reduce((acc, r) => acc + r.healthScore, 0) / records.length).toFixed(1)
        : '0.0';

    return {
      totalShops,
      thrivingAndActive,
      needsAttention,
      avgScore: Number(avgScore),
    };
  }, [records]);

  const handleResolveBug = async (bugId: string) => {
    const ok = await updateAppBugStatus(bugId, 'Resolved');
    if (ok) {
      setBugs((prev) => prev.map((b) => (b.id === bugId ? { ...b, status: 'Resolved' } : b)));
      setActionNotice('Bug report marked as Resolved in AWS RDS.');
      setTimeout(() => setActionNotice(''), 3000);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#e8276b]" />
              <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
                App Bugs &amp; Shop Health
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25 text-[10px] font-extrabold uppercase tracking-wider">
                Real RDS Diagnostics
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#71717a] mt-1">
              Live mobile exception reports from app_bug_reports alongside genuine studio activity health.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#e8276b] bg-[#ffeef4] px-3 py-1.5 rounded-xl border border-[#e8276b]/25 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#e8276b]" />
              <span>{criticalBugsCount} Critical · {openBugsCount} Open Bugs</span>
            </span>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="pt-3 border-t border-black/[0.16] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-[#faf8f9] p-1 rounded-xl border border-black/[0.16] text-xs">
            {(['All', 'Thriving', 'Needs Attention', 'Critical'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setSelectedVitality(v)}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  selectedVitality === v
                    ? 'bg-white text-[#e8276b] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                {v === 'All' ? 'All Shops' : v}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search shop, phone, city or bug..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] focus:bg-white transition-all text-[#121214]"
            />
          </div>
        </div>

        {actionNotice && (
          <div className="p-2.5 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
            <span>{actionNotice}</span>
          </div>
        )}
      </div>

      {/* 2. Four Real KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider">
              Total Shops
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <Building2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">
            {loading ? '—' : kpis.totalShops.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-[#71717a] mt-1">Registered in AWS RDS</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Open App Bugs
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <Bug className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">
            {loading ? '—' : openBugsCount}
          </div>
          <div className="text-[11px] text-[#71717a] mt-1">
            {bugs.length} total crash/bug reports logged
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#121214] uppercase tracking-wider">
              Needs Attention
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <AlertCircle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">
            {loading ? '—' : kpis.needsAttention}
          </div>
          <div className="text-[11px] text-[#71717a] mt-1">Zero-order or bug-flagged studios</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Average Health Score
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <HeartPulse className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">
            {loading ? '—' : `${kpis.avgScore}%`}
          </div>
          <div className="text-[11px] text-[#71717a] mt-1">
            {kpis.thrivingAndActive} thriving / stable studios
          </div>
        </div>
      </div>

      {/* 3. Real Crash / Bug Reports Ledger */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Bug className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Reported App Bugs &amp; Exceptions
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {bugs.length} reports
            </span>
          </div>
          <span className="text-xs text-[#71717a]">Live records from /api/v1/telemetry/bug</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#71717a] border-b border-black/[0.16]">
              <tr>
                <th className="px-4 py-3 font-bold">Studio &amp; Platform</th>
                <th className="px-4 py-3 font-bold">Screen</th>
                <th className="px-4 py-3 font-bold">Severity</th>
                <th className="px-4 py-3 font-bold min-w-[260px]">Error Message</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {bugs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-xs text-[#71717a]">
                    {loading
                      ? 'Loading bug reports from AWS RDS...'
                      : '0 runtime app bugs reported in AWS RDS.'}
                  </td>
                </tr>
              ) : (
                bugs.map((bug) => (
                  <tr key={bug.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[#121214]">{bug.shopName}</div>
                      <div className="text-[11px] text-[#71717a]">
                        {bug.platform} v{bug.appVersion} · {bug.reportedAt}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#121214]">{bug.screenName}</td>
                    <td className="px-4 py-3.5 uppercase font-bold text-[#e8276b]">{bug.severity}</td>
                    <td className="px-4 py-3.5 text-[#121214] max-w-md truncate">{bug.errorMessage}</td>
                    <td className="px-4 py-3.5">
                      <span className="px-2 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b] font-bold text-[11px]">
                        {bug.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {bug.status !== 'Resolved' && (
                        <button
                          type="button"
                          onClick={() => handleResolveBug(bug.id)}
                          className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#ffeef4] text-[#e8276b] hover:bg-[#ffe0ec] border border-[#e8276b]/25"
                        >
                          Mark Resolved
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Real Studio Vitality Matrix */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Studio Vitality Matrix
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {filteredRecords.length} shops
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#71717a] border-b border-black/[0.16]">
              <tr>
                <th className="px-4 py-3 font-bold">Shop</th>
                <th className="px-4 py-3 font-bold min-w-[140px]">Health Score</th>
                <th className="px-4 py-3 font-bold text-center">Vitality</th>
                <th className="px-4 py-3 font-bold">Operational Metrics</th>
                <th className="px-4 py-3 font-bold">Owner Contact</th>
                <th className="px-4 py-3 font-bold text-right">Call</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-xs text-[#71717a]">
                    {loading ? 'Loading studio vitality from AWS RDS...' : 'No shops match the selected filter.'}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((item) => (
                  <tr key={item.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[#121214]">{item.shopName}</div>
                      <div className="text-[11px] text-[#71717a]">{item.city}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-between text-xs font-bold mb-1">
                        <span className="text-[#e8276b]">{item.healthScore} / 100</span>
                        <span className="text-[10px] text-[#71717a]">{item.lastActive}</span>
                      </div>
                      <div className="w-full bg-black/[0.08] rounded-full h-1.5 overflow-hidden">
                        <div className="h-full rounded-full bg-[#e8276b]" style={{ width: `${item.healthScore}%` }} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25">
                        {item.vitality}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[#121214]">{item.ordersCount} Orders</div>
                      <div className="text-[11px] text-[#71717a]">{item.customersCount} Clients</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[#121214]">{item.ownerName}</div>
                      <div className="text-[11px] text-[#71717a] font-mono">{item.ownerPhone}</div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <a
                        href={`tel:${item.ownerPhone}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#121214] bg-white border border-black/[0.18] rounded-lg hover:border-[#e8276b]/40"
                      >
                        <PhoneCall className="w-3 h-3 text-[#e8276b]" />
                        <span>Call</span>
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AppBugsView;
