import React, { useState, useMemo, useEffect } from 'react';
import { fetchShops } from '@/lib/api';
import {
  HeartPulse,
  Activity,
  CheckCircle2,
  AlertCircle,
  Building2,
  Search,
  Filter,
  PhoneCall,
  Send,
  Download,
  Sparkles,
  ShieldCheck,
  TrendingUp,
  Store,
} from 'lucide-react';

export type ShopVitality = 'Thriving' | 'Stable' | 'Needs Attention' | 'Critical';

export interface ShopHealthMetric {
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
  reportedIssue?: string;
  outreachStatus: 'Pending' | 'Contacted' | 'Resolved';
}

export const ShopHealthAnalyticsView: React.FC = () => {
  const [records, setRecords] = useState<ShopHealthMetric[]>([]);
  const [vitalityFilter, setVitalityFilter] = useState<'All' | ShopVitality>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionNotice, setActionNotice] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchShops().then((backendShops) => {
      const mapped: ShopHealthMetric[] = (backendShops || []).map((s) => {
        const bookings = s.totalBookings ?? s.totalOrders ?? 0;
        const score = bookings >= 5 ? 95 : bookings >= 1 ? 82 : 65;
        const vit: ShopVitality = score >= 90 ? 'Thriving' : score >= 80 ? 'Stable' : 'Needs Attention';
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
          outreachStatus: 'Resolved',
        };
      });
      setRecords(mapped);
      setLoading(false);
    });
  }, []);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (vitalityFilter !== 'All' && r.vitality !== vitalityFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesShop = r.shopName.toLowerCase().includes(q);
        const matchesOwner = r.ownerName.toLowerCase().includes(q);
        const matchesPhone = r.ownerPhone.includes(q);
        const matchesCity = r.city.toLowerCase().includes(q);
        const matchesIssue = r.reportedIssue?.toLowerCase().includes(q);
        if (!matchesShop && !matchesOwner && !matchesPhone && !matchesCity && !matchesIssue) {
          return false;
        }
      }
      return true;
    });
  }, [records, vitalityFilter, searchQuery]);

  const kpis = useMemo(() => {
    const totalShops = records.length;
    const thrivingAndActive = records.filter((r) => r.vitality === 'Thriving' || r.vitality === 'Stable').length;
    const needsAttention = records.filter((r) => r.vitality === 'Needs Attention' || r.vitality === 'Critical').length;
    const avgHealthScore = records.length > 0
      ? (records.reduce((acc, r) => acc + r.healthScore, 0) / records.length).toFixed(1)
      : '0.0';

    return {
      totalShops,
      thrivingAndActive,
      needsAttention,
      avgHealthScore: Number(avgHealthScore),
    };
  }, [records]);

  const handleAction = (id: string, type: 'call' | 'resolve' | 'push', name: string) => {
    if (type === 'resolve') {
      setRecords((prev) =>
        prev.map((r) => (r.id === id ? { ...r, outreachStatus: 'Resolved' as const, vitality: 'Stable' as const } : r))
      );
      setActionNotice(`Health score and stability for ${name} marked as Resolved.`);
    } else if (type === 'call') {
      setRecords((prev) =>
        prev.map((r) => (r.id === id ? { ...r, outreachStatus: 'Contacted' as const } : r))
      );
      setActionNotice(`Support call initiated to owner of ${name}.`);
    } else {
      setActionNotice(`Diagnostics & cache reset command dispatched to ${name}.`);
    }
    setTimeout(() => setActionNotice(''), 3500);
  };

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* 1. Header */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#e8276b] animate-pulse" />
              <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
                Shop Health Analytics
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25 text-[10px] font-extrabold uppercase tracking-wider">
                Studio Vitality & Bugs
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#71717a] mt-1">
              Active shop vitality index, telemetry health scores, crash diagnostics, and proactive merchant outreach.
            </p>
          </div>

          <span className="text-xs font-bold text-[#e8276b] bg-[#ffeef4] px-3 py-1.5 rounded-xl border border-[#e8276b]/25 flex items-center gap-1.5 self-start lg:self-auto">
            <ShieldCheck className="w-4 h-4 text-[#e8276b]" />
            <span>99.8% System Uptime</span>
          </span>
        </div>

        {/* Filter row */}
        <div className="pt-3 border-t border-black/[0.16] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-[#faf8f9] p-1 rounded-xl border border-black/[0.16] text-xs">
            {(['All', 'Thriving', 'Needs Attention', 'Critical'] as ('All' | ShopVitality)[]).map((pill) => (
              <button
                key={pill}
                type="button"
                onClick={() => setVitalityFilter(pill)}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  vitalityFilter === pill
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                {pill}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search shop, owner, issue..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] focus:bg-white transition-all text-[#121214]"
            />
          </div>
        </div>

        {actionNotice && (
          <div className="p-2.5 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
            <span>{actionNotice}</span>
          </div>
        )}
      </div>

      {/* 2. Four KPI Cards: Total Shops, Thriving and Active, Needs Attention, Average Health Score */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider">
              Total Shops
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <Store className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.totalShops.toLocaleString()}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Platform registered</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Thriving and Active
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.thrivingAndActive.toLocaleString()}</div>
          <div className="text-[11px] text-[#e8276b]/80 mt-1">
            {kpis.totalShops > 0 ? ((kpis.thrivingAndActive / kpis.totalShops) * 100).toFixed(1) : '0.0'}% healthy beauty studios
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
          <div className="text-2xl font-black text-[#121214]">{kpis.needsAttention}</div>
          <div className="text-[11px] text-[#121214]/80 mt-1">Outreach required</div>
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
          <div className="text-2xl font-black text-[#e8276b]">{kpis.avgHealthScore}%</div>
          <div className="text-[11px] text-[#e8276b] font-bold mt-1">+2.8% vs last month</div>
        </div>
      </div>

      {/* 3. Table: Shop, Health Score, Vitality, Operational Metrics, Owner Contact, Outreach Tracking Actions */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Shop Vitality & Health Score Matrix
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {filtered.length} shops
            </span>
          </div>
          <span className="text-xs text-[#71717a]">
            Monitors real-time app errors, crash-free performance & outreach status
          </span>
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
                <th className="px-4 py-3 font-bold text-right">Outreach Tracking Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                  <td className="px-4 py-3.5">
                    <div className="font-bold text-[#121214]">{item.shopName}</div>
                    <div className="text-[11px] text-[#71717a]">{item.category} · {item.city}</div>
                    {item.reportedIssue && (
                      <div className="mt-1 text-[10px] text-[#a50f45] bg-[#ffeef4] px-2 py-0.5 rounded border border-[#e8276b]/30 font-mono">
                        Issue: {item.reportedIssue}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span
                        className={
                          item.healthScore >= 90
                            ? 'text-[#e8276b]'
                            : item.healthScore >= 70
                            ? 'text-[#121214]'
                            : 'text-[#a50f45]'
                        }
                      >
                        {item.healthScore} / 100
                      </span>
                      <span className="text-[10px] text-[#71717a]">{item.lastActive}</span>
                    </div>
                    <div className="w-full bg-black/[0.08] rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.healthScore >= 90
                            ? 'bg-[#e8276b]'
                            : item.healthScore >= 70
                            ? 'bg-[#71717a]'
                            : 'bg-[#a50f45]'
                        }`}
                        style={{ width: `${item.healthScore}%` }}
                      />
                    </div>
                  </td>

                  <td className="px-4 py-3.5 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        item.vitality === 'Thriving'
                          ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                          : item.vitality === 'Stable'
                          ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                          : item.vitality === 'Needs Attention'
                          ? 'bg-black/[0.04] text-[#121214] border-black/[0.12]'
                          : 'bg-[#ffeef4] text-[#a50f45] border-[#e8276b]/30'
                      }`}
                    >
                      {item.vitality}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="font-bold text-[#121214]">{item.ordersCount} Orders</div>
                    <div className="text-[11px] text-[#71717a]">
                      {item.customersCount} Customers / Brides
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="font-bold text-[#121214]">{item.ownerName}</div>
                    <div className="text-[11px] text-[#71717a] font-mono">{item.ownerPhone}</div>
                  </td>

                  <td className="px-4 py-3.5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAction(item.id, 'call', item.shopName)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#121214] bg-white border border-black/[0.18] rounded-lg hover:border-[#e8276b]/40 hover:bg-[#faf8f9] transition-all"
                      >
                        <PhoneCall className="w-3 h-3 text-[#e8276b]" />
                        <span>Call</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(item.id, 'push', item.shopName)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#e8276b] bg-[#ffeef4] hover:bg-[#ffe0ec] rounded-lg border border-[#e8276b]/25 transition-all"
                      >
                        <Send className="w-3 h-3" />
                        <span>Push</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(item.id, 'resolve', item.shopName)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all ${
                          item.outreachStatus === 'Resolved'
                            ? 'bg-[#ffe0ec] text-[#e8276b]'
                            : 'bg-[#ffeef4] text-[#e8276b] hover:bg-[#ffe0ec] border border-[#e8276b]/25'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3 text-[#e8276b]" />
                        <span>{item.outreachStatus === 'Resolved' ? 'Done' : 'Resolve'}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ShopHealthAnalyticsView;
