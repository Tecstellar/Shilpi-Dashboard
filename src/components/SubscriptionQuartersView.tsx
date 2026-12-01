import React, { useState, useMemo, useEffect } from 'react';
import {
  Store,
  Calendar,
  MapPin,
  AlertTriangle,
  Crown,
  Search,
  Download,
  ArrowUpDown,
  ShoppingBag,
  Sparkles,
  CheckCircle2,
  Eye,
} from 'lucide-react';
import { fetchShops, getCachedSnapshot, BackendShopRecord } from '@/lib/api';

export interface ShopQuotaRecord {
  id: string;
  shopName: string;
  ownerName: string;
  location: string;
  city: string;
  registrationDate: string;
  registrationDateIso: string;
  ordersDone: number;
  totalRevenue: string;
  totalRevenueNumeric: number;
  freeQuotaLimit: number;
  plan: 'Free Plan' | 'Pro Plan';
  daysAgo: number;
}

export interface SubscriptionQuartersViewProps {
  mode?: 'shop-analytics' | 'shop-directory' | 'subscription-quarters' | string;
  onViewShop?: (shopId: string) => void;
}

function mapShopsToQuota(realShops: BackendShopRecord[]): ShopQuotaRecord[] {
  return (realShops || []).map((s) => ({
    id: s.id,
    shopName: s.shop || s.businessName || 'Shilpi Studio',
    ownerName: s.name || s.ownerName || 'Studio Owner',
    location: s.location,
    city: s.city,
    registrationDate: s.registeredDate,
    registrationDateIso: s.registeredDateIso,
    ordersDone: s.totalOrders ?? s.totalBookings ?? 0,
    totalRevenue: s.totalRevenue || '₹0',
    totalRevenueNumeric: s.totalRevenueNumeric ?? s.totalRevenueINR ?? 0,
    freeQuotaLimit: 100,
    plan: s.plan === 'Pro Plan' ? 'Pro Plan' : 'Free Plan',
    daysAgo: s.daysActive,
  }));
}

export const SubscriptionQuartersView: React.FC<SubscriptionQuartersViewProps> = ({
  mode = 'subscription-quarters',
  onViewShop,
}) => {
  const initialCached = getCachedSnapshot<BackendShopRecord[]>('shops');
  const [records, setRecords] = useState<ShopQuotaRecord[]>(() =>
    initialCached ? mapShopsToQuota(initialCached) : []
  );
  const [loading, setLoading] = useState(!initialCached);

  useEffect(() => {
    fetchShops().then((realShops) => {
      setRecords(mapShopsToQuota(realShops || []));
      setLoading(false);
    });
  }, []);

  const [exactRegDate, setExactRegDate] = useState<string>('');
  const [selectedCity, setSelectedCity] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'mostSales' | 'fewestSales' | 'oldestToNewest'>('mostSales');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportNotice, setExportNotice] = useState<string>('');

  const pageTitle =
    mode === 'shop-analytics'
      ? 'Shop Analytics'
      : mode === 'shop-directory'
      ? 'Shop Directory'
      : 'Subscription and Quarters';

  const cities = useMemo(() => {
    return Array.from(new Set(records.map((r) => r.city).filter(Boolean))).sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records
      .filter((rec) => {
        if (exactRegDate && rec.registrationDateIso !== exactRegDate) return false;
        if (selectedCity !== 'All' && rec.city !== selectedCity) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchesShop = rec.shopName.toLowerCase().includes(q);
          const matchesOwner = rec.ownerName.toLowerCase().includes(q);
          const matchesLocation = rec.location.toLowerCase().includes(q);
          const matchesCity = rec.city.toLowerCase().includes(q);
          if (!matchesShop && !matchesOwner && !matchesLocation && !matchesCity) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'mostSales') return b.ordersDone - a.ordersDone;
        if (sortBy === 'fewestSales') return a.ordersDone - b.ordersDone;
        return new Date(a.registrationDateIso).getTime() - new Date(b.registrationDateIso).getTime();
      });
  }, [records, exactRegDate, selectedCity, sortBy, searchQuery]);

  const kpis = useMemo(() => {
    const totalRegistered = records.length;
    const freeTierActive = records.filter((r) => r.plan === 'Free Plan').length;
    const nearingLimit = records.filter(
      (r) => r.plan === 'Free Plan' && r.ordersDone >= 50 && r.ordersDone < 100
    ).length;
    const proRequired = records.filter(
      (r) => r.plan === 'Free Plan' && r.ordersDone >= 100
    ).length;
    const totalOrdersDone = records.reduce((acc, r) => acc + r.ordersDone, 0);

    return {
      totalRegistered,
      freeTierActive,
      nearingLimit,
      proRequired,
      totalOrdersDone,
    };
  }, [records]);

  const handleExportCSV = () => {
    setExportNotice('Exporting Studio Quota and Subscriptions ledger to CSV...');
    setTimeout(() => {
      const headers =
        'Shop Name,Owner,Location,City,Registration Date,Sales Done,100 Free Quarter Progress,Sales Left,Plan Status,Bills\n';
      const rows = filteredRecords
        .map((r) => {
          const salesLeft = r.plan === 'Pro Plan' ? 'Unlimited (Pro)' : Math.max(0, 100 - r.ordersDone);
          const planStatus =
            r.plan === 'Pro Plan'
              ? 'Pro Plan Active'
              : r.ordersDone >= 100
              ? 'Pro Required'
              : r.ordersDone >= 50
              ? 'Nearing Limit'
              : 'Free Tier Active';
          return `"${r.shopName}","${r.ownerName}","${r.location}","${r.city}","${r.registrationDate}","${r.totalRevenue}","${r.ordersDone}/100","${salesLeft}","${planStatus}","${r.ordersDone}"`;
        })
        .join('\n');
      const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Shilpi_Studio_Quotas_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setExportNotice('Studio Quota export complete!');
      setTimeout(() => setExportNotice(''), 3000);
    }, 400);
  };

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* 1. Header & Date Targeting Controls */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
              {pageTitle}
            </h1>
            <p className="text-xs sm:text-sm text-[#71717a] mt-1">
              All time data for registered beauty studios, 100 free sales progress, remaining quota, and plan upgrades.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] via-[#e8276b] to-[#b80f4b] rounded-xl shadow-sm shadow-[#e8276b]/20 hover:opacity-95 transition-all self-start lg:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-white" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Filter Row: Single Date Picker, City, Sort, Search */}
        <div className="pt-3 border-t border-black/[0.16] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Single Date Picker */}
            <div className="flex items-center gap-1.5 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16] text-xs">
              <Calendar className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="text-[#71717a] font-medium">Date:</span>
              <input
                type="date"
                aria-label="Filter by Registration Date"
                value={exactRegDate}
                onChange={(e) => setExactRegDate(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#121214] outline-none cursor-pointer"
              />
              {exactRegDate && (
                <button
                  type="button"
                  onClick={() => setExactRegDate('')}
                  className="text-[10px] text-[#a50f45] font-bold hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            {/* City Filter */}
            <div className="flex items-center gap-2 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16] text-xs">
              <MapPin className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="font-medium text-[#71717a]">City:</span>
              <select
                aria-label="Filter by City"
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="bg-transparent font-bold text-[#121214] outline-none cursor-pointer"
              >
                <option value="All">All Cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16] text-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="font-medium text-[#71717a]">Sort:</span>
              <select
                aria-label="Sort Order"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent font-bold text-[#121214] outline-none cursor-pointer"
              >
                <option value="mostSales">Most Sales Completed</option>
                <option value="fewestSales">Fewest Sales</option>
                <option value="oldestToNewest">Oldest to Newest</option>
              </select>
            </div>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-56">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search studio, owner, area..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] focus:bg-white transition-all text-[#121214]"
            />
          </div>
        </div>

        {exportNotice && (
          <div className="p-2.5 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}
      </div>

      {/* 2. KPI Cards (All Time) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider">
              Studios Registered
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <Store className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.totalRegistered}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Platform beauty studios</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Free Tier Active
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <ShoppingBag className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.freeTierActive}</div>
          <div className="text-[11px] text-[#e8276b]/80 mt-1">Under 100 free sales</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#121214] uppercase tracking-wider">
              Nearing Limit (50–99)
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.nearingLimit}</div>
          <div className="text-[11px] text-[#121214]/80 mt-1">Prime conversion targets</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#a50f45] uppercase tracking-wider">
              Pro Required (&ge;100)
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#a50f45] flex items-center justify-center">
              <Crown className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#a50f45]">{kpis.proRequired}</div>
          <div className="text-[11px] text-[#a50f45]/80 mt-1">Free quota exhausted</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Bills Completed
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.totalOrdersDone.toLocaleString()}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Across all beauty studios</div>
        </div>
      </div>

      {/* 3. Table */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              {pageTitle} Ledger
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {filteredRecords.length} studios
            </span>
          </div>
          <span className="text-xs text-[#71717a]">
            All time 100 free quarter progress ledger
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#27272a] border-b border-black/[0.16]">
              <tr>
                <th className="px-4 py-3 font-bold">Shop and Location</th>
                <th className="px-4 py-3 font-bold">Registration Date</th>
                <th className="px-4 py-3 font-bold text-right">Sales Done</th>
                <th className="px-4 py-3 font-bold min-w-[180px]">100 Free Quarter Progress</th>
                <th className="px-4 py-3 font-bold text-center">Sales Left</th>
                <th className="px-4 py-3 font-bold text-center">Plan Status</th>
                <th className="px-4 py-3 font-bold text-center">Bills</th>
                <th className="px-4 py-3 font-bold text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12] tabular-nums">
              {loading && filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-xs text-[#71717a]">
                    Loading beauty studio data...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-xs text-[#71717a]">
                    No beauty studios match the selected date or search filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((item) => {
                  const isPro = item.plan === 'Pro Plan';
                  const percent = Math.min(100, (item.ordersDone / item.freeQuotaLimit) * 100);
                  const salesLeft = isPro ? 'Unlimited' : Math.max(0, item.freeQuotaLimit - item.ordersDone);

                  return (
                    <tr key={item.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                      {/* Shop and Location */}
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-[#121214]">{item.shopName}</div>
                        <div className="text-[11px] text-[#3f3f46]">
                          {item.ownerName} · {item.location}, {item.city}
                        </div>
                      </td>

                      {/* Registration Date */}
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-[#121214]">{item.registrationDate}</div>
                        <div className="text-[11px] text-[#3f3f46]">
                          {item.daysAgo === 0 ? 'Today' : `${item.daysAgo} days ago`}
                        </div>
                      </td>

                      {/* Sales Done */}
                      <td className="px-4 py-3.5 text-right font-black text-sm text-[#121214]">
                        {item.totalRevenue}
                      </td>

                      {/* 100 Free Quarter Progress */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                          <span className={item.ordersDone >= 100 ? 'text-[#a50f45]' : 'text-[#121214]'}>
                            {item.ordersDone} / 100
                          </span>
                          <span className="text-[#3f3f46] font-semibold">{percent.toFixed(0)}%</span>
                        </div>
                        <div className="w-full bg-black/[0.08] rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isPro
                                ? 'bg-[#e8276b]'
                                : item.ordersDone >= 100
                                ? 'bg-[#a50f45]'
                                : item.ordersDone >= 50
                                ? 'bg-[#71717a]'
                                : 'bg-[#e8276b]'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </td>

                      {/* Sales Left */}
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`font-mono font-bold ${
                            isPro
                              ? 'text-[#e8276b]'
                              : salesLeft === 0
                              ? 'text-[#a50f45]'
                              : typeof salesLeft === 'number' && salesLeft < 20
                              ? 'text-[#121214]'
                              : 'text-[#e8276b]'
                          }`}
                        >
                          {salesLeft === 0 ? '0 (Cutoff)' : isPro ? 'Unlimited' : `${salesLeft} left`}
                        </span>
                      </td>

                      {/* Plan Status */}
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isPro
                              ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/30'
                              : item.ordersDone >= 100
                              ? 'bg-[#ffeef4] text-[#a50f45] border-[#e8276b]/30'
                              : item.ordersDone >= 50
                              ? 'bg-black/[0.04] text-[#121214] border-black/[0.12]'
                              : 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                          }`}
                        >
                          {isPro
                            ? 'Pro Plan Active'
                            : item.ordersDone >= 100
                            ? 'Pro Required'
                            : item.ordersDone >= 50
                            ? 'Nearing Limit'
                            : 'Free Tier Active'}
                        </span>
                      </td>

                      {/* Bills */}
                      <td className="px-4 py-3.5 text-center font-mono font-bold text-[#121214]">
                        {item.ordersDone} bills
                      </td>

                      {/* View Button -> Navigates to Overview popup */}
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onViewShop?.(item.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-[#121214] bg-white hover:bg-[#ffeef4] hover:text-[#e8276b] border border-black/[0.18] hover:border-[#e8276b]/40 rounded-lg transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#e8276b]" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionQuartersView;
