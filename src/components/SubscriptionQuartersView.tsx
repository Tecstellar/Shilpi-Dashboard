import React, { useState, useMemo, useEffect } from 'react';
import {
  Store,
  Calendar,
  MapPin,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Crown,
  Search,
  Download,
  ArrowUpDown,
  ShoppingBag,
  Sparkles,
  ChevronDown,
} from 'lucide-react';
import { fetchShops, BackendShopRecord } from '@/lib/api';

export type QuotaStatusFilter =
  | 'All'
  | 'Free Tier Active'
  | 'Nearing Limit 50-99'
  | 'Pro Required'
  | 'Pro Plan Active';

export interface ShopQuotaRecord {
  id: string;
  shopName: string;
  ownerName: string;
  location: string;
  city: string;
  registrationDate: string;
  registrationDateIso: string; // for date targeting
  ordersDone: number; // completed orders
  freeQuotaLimit: number; // 100 free orders limit
  plan: 'Free Plan' | 'Pro Plan';
  daysAgo: number;
}

export const SubscriptionQuartersView: React.FC = () => {
  const [records, setRecords] = useState<ShopQuotaRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchShops().then((realShops) => {
      const mapped: ShopQuotaRecord[] = (realShops || []).map((s) => ({
        id: s.id,
        shopName: s.shop,
        ownerName: s.name,
        location: s.location,
        city: s.city,
        registrationDate: s.registeredDate,
        registrationDateIso: s.registeredDateIso,
        ordersDone: s.totalOrders,
        freeQuotaLimit: 100,
        plan: s.plan === 'Pro Plan' ? 'Pro Plan' : 'Free Plan',
        daysAgo: s.daysActive,
      }));
      setRecords(mapped);
      setLoading(false);
    });
  }, []);

  // Preset filter state
  const [datePreset, setDatePreset] = useState<'All' | 'Today' | 'Yesterday' | '7days' | '30days'>('All');
  const [exactRegDate, setExactRegDate] = useState<string>('');
  const [selectedCity, setSelectedCity] = useState<string>('All');
  const [selectedQuotaPill, setSelectedQuotaPill] = useState<QuotaStatusFilter>('All');
  const [sortBy, setSortBy] = useState<'mostSales' | 'fewestSales' | 'oldestToNewest'>('mostSales');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportNotice, setExportNotice] = useState<string>('');

  // Unique cities list
  const cities = useMemo(() => {
    return Array.from(new Set(records.map((r) => r.city))).sort();
  }, [records]);

  // Filtered dataset
  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      // Date preset
      if (datePreset === 'Today' && rec.daysAgo !== 0) return false;
      if (datePreset === 'Yesterday' && rec.daysAgo !== 1) return false;
      if (datePreset === '7days' && rec.daysAgo > 7) return false;
      if (datePreset === '30days' && rec.daysAgo > 30) return false;

      // Exact registration date
      if (exactRegDate && rec.registrationDateIso !== exactRegDate) return false;

      // City filter
      if (selectedCity !== 'All' && rec.city !== selectedCity) return false;

      // Quota Status Pill Filter
      if (selectedQuotaPill === 'Free Tier Active' && rec.plan !== 'Free Plan') return false;
      if (selectedQuotaPill === 'Pro Plan Active' && rec.plan !== 'Pro Plan') return false;
      if (selectedQuotaPill === 'Nearing Limit 50-99') {
        if (rec.plan === 'Pro Plan' || rec.ordersDone < 50 || rec.ordersDone >= 100) return false;
      }
      if (selectedQuotaPill === 'Pro Required') {
        if (rec.plan === 'Pro Plan' || rec.ordersDone < 100) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesShop = rec.shopName.toLowerCase().includes(q);
        const matchesOwner = rec.ownerName.toLowerCase().includes(q);
        const matchesLocation = rec.location.toLowerCase().includes(q);
        const matchesCity = rec.city.toLowerCase().includes(q);
        if (!matchesShop && !matchesOwner && !matchesLocation && !matchesCity) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'mostSales') return b.ordersDone - a.ordersDone;
      if (sortBy === 'fewestSales') return a.ordersDone - b.ordersDone;
      return new Date(a.registrationDateIso).getTime() - new Date(b.registrationDateIso).getTime();
    });
  }, [datePreset, exactRegDate, selectedCity, selectedQuotaPill, sortBy, searchQuery]);

  // Aggregate KPI Calculations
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
    setExportNotice('Exporting Shop Quota & Subscriptions ledger to CSV...');
    setTimeout(() => {
      const headers = 'Shop Name,Owner,Location,City,Registration Date,Orders Done,Quota Progress,Sales Left,Plan Status\n';
      const rows = filteredRecords
        .map((r) => {
          const salesLeft = r.plan === 'Pro Plan' ? 'Unlimited (Pro)' : Math.max(0, 100 - r.ordersDone);
          const planStatus = r.plan === 'Pro Plan' ? 'Pro Plan Active' : r.ordersDone >= 100 ? 'Pro Required' : r.ordersDone >= 50 ? 'Nearing Limit' : 'Free Tier Active';
          return `"${r.shopName}","${r.ownerName}","${r.location}","${r.city}","${r.registrationDate}","${r.ordersDone}","${r.ordersDone}/100","${salesLeft}","${planStatus}"`;
        })
        .join('\n');
      const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Shilpi_Shop_Quotas_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setExportNotice('Shop Quota export complete!');
      setTimeout(() => setExportNotice(''), 3000);
    }, 500);
  };

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* 1. Header & Date Targeting Controls */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#e8276b] animate-pulse" />
              <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
                Subscription and Order Quotas
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/30 text-[10px] font-extrabold uppercase tracking-wider">
                100 Free Bills Enforcement
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#71717a] mt-1">
              Monitors free billing limits, saloons approaching quota exhaustion, and converts high-volume merchants to Pro subscriptions.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] via-[#e8276b] to-[#b80f4b] rounded-xl shadow-sm shadow-[#e8276b]/20 hover:opacity-95 transition-all self-start lg:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-white" />
            <span>Export Quota Ledger</span>
          </button>
        </div>

        {/* Date Presets, Exact Registration Date, City Filter & Sorting */}
        <div className="pt-3 border-t border-black/[0.16] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Filter Presets: All, Today, Yesterday, Last 7 Days, Last 30 Days */}
            <div className="flex items-center gap-1 bg-[#faf8f9] p-1 rounded-xl border border-black/[0.16] text-xs">
              <span className="text-[11px] font-bold text-[#71717a] px-2 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-[#e8276b]" /> Presets:
              </span>
              <button
                type="button"
                onClick={() => { setDatePreset('All'); setExactRegDate(''); }}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  datePreset === 'All' && !exactRegDate
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => { setDatePreset('Today'); setExactRegDate(''); }}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  datePreset === 'Today'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => { setDatePreset('Yesterday'); setExactRegDate(''); }}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  datePreset === 'Yesterday'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                Yesterday
              </button>
              <button
                type="button"
                onClick={() => { setDatePreset('7days'); setExactRegDate(''); }}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  datePreset === '7days'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                Last 7 Days
              </button>
              <button
                type="button"
                onClick={() => { setDatePreset('30days'); setExactRegDate(''); }}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  datePreset === '30days'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                Last 30 Days
              </button>
            </div>

            {/* Exact Registration Date Picker */}
            <div className="flex items-center gap-1.5 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16] text-xs">
              <span className="text-[#71717a] font-medium">Exact Date:</span>
              <input
                type="date"
                value={exactRegDate}
                onChange={(e) => {
                  setExactRegDate(e.target.value);
                  setDatePreset('All');
                }}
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

            {/* City-wise Filter */}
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
                  <option key={c} value={c}>{c}</option>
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
              placeholder="Search shop, owner, area..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] focus:bg-white transition-all text-[#121214]"
            />
          </div>
        </div>

        {/* Filter Pills: All Quota Status, Free Tier Active, Nearing Limit 50-99, Pro Required, Pro Plan Active */}
        <div className="pt-2 flex items-center gap-2 flex-wrap text-xs">
          <span className="font-bold text-[#71717a] text-[11px] uppercase tracking-wider">
            Quota Status:
          </span>
          {(
            [
              'All',
              'Free Tier Active',
              'Nearing Limit 50-99',
              'Pro Required',
              'Pro Plan Active',
            ] as QuotaStatusFilter[]
          ).map((pill) => (
            <button
              key={pill}
              type="button"
              onClick={() => setSelectedQuotaPill(pill)}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all border ${
                selectedQuotaPill === pill
                  ? 'bg-[#121214] text-white border-[#121214] shadow-sm'
                  : 'bg-white text-[#71717a] border-black/[0.16] hover:border-black/[0.2] hover:text-[#121214]'
              }`}
            >
              {pill}
            </button>
          ))}
        </div>

        {exportNotice && (
          <div className="p-2.5 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}
      </div>

      {/* 2. KPI Cards: Shops Registered, Free Tier Active, Nearing Limit, Pro Required, Orders Completed */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Shops Registered */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider">
              Shops Registered
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <Store className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.totalRegistered}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Platform salons</div>
        </div>

        {/* Free Tier Active */}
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
          <div className="text-[11px] text-[#e8276b]/80 mt-1">Under 100 free orders</div>
        </div>

        {/* Nearing Limit (50-99) */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#121214] uppercase tracking-wider">
              Nearing Limit (50-99)
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.nearingLimit}</div>
          <div className="text-[11px] text-[#121214]/80 mt-1">Prime conversion targets</div>
        </div>

        {/* Pro Required */}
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

        {/* Orders Completed */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Orders Completed
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.totalOrdersDone.toLocaleString()}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Across all salons</div>
        </div>
      </div>

      {/* 3. Table: Shop and Location, Registration Date, Orders Done, Free Quota Progress, Sales Left, Plan Status */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Shop Quotas & Free Limit Tracking
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {filteredRecords.length} shops
            </span>
          </div>
          <span className="text-xs text-[#71717a]">
            100 orders free limit policy cutoff ledger
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#71717a] border-b border-black/[0.16]">
              <tr>
                <th className="px-4 py-3 font-bold">Shop and Location</th>
                <th className="px-4 py-3 font-bold">Registration Date</th>
                <th className="px-4 py-3 font-bold text-center">Orders Done</th>
                <th className="px-4 py-3 font-bold min-w-[170px]">Free Quota Progress</th>
                <th className="px-4 py-3 font-bold text-center">Sales Left</th>
                <th className="px-4 py-3 font-bold text-right">Plan Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-xs text-[#71717a]">
                    No shops match the selected date or quota status criteria.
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
                        <div className="text-[11px] text-[#71717a]">
                          {item.ownerName} · {item.location}, {item.city}
                        </div>
                      </td>

                      {/* Registration Date */}
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-[#121214]">{item.registrationDate}</div>
                        <div className="text-[11px] text-[#71717a]">
                          {item.daysAgo === 0 ? 'Today' : `${item.daysAgo} days ago`}
                        </div>
                      </td>

                      {/* Orders Done */}
                      <td className="px-4 py-3.5 text-center font-black text-sm text-[#121214]">
                        {item.ordersDone}
                      </td>

                      {/* Free Quota Progress */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                          <span className={item.ordersDone >= 100 ? 'text-[#a50f45]' : 'text-[#121214]'}>
                            {item.ordersDone} / 100
                          </span>
                          <span className="text-[#71717a] font-normal">{percent.toFixed(0)}%</span>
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
                          {salesLeft === 0 ? '0 (Cutoff)' : `${salesLeft} bills`}
                        </span>
                      </td>

                      {/* Plan Status */}
                      <td className="px-4 py-3.5 text-right">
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
