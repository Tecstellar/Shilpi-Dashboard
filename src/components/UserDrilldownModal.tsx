import React, { useState, useMemo, useEffect } from 'react';
import { fetchShops, BackendShopRecord } from '@/lib/api';
import {
  X,
  Search,
  Download,
  Phone,
  MapPin,
  Calendar,
  Sparkles,
  ShieldCheck,
  Zap,
  ArrowUpRight,
  Filter,
} from 'lucide-react';

export interface UserDrilldownRecord {
  id: string;
  studioName: string;
  ownerName: string;
  phone: string;
  city: string;
  state: string;
  timestamp: string;
  plan: 'Free Starter' | 'Studio Pro' | 'Elite Annual';
  lastAction: string;
  device: string;
}

interface UserDrilldownModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  dateStr: string;
  dateIso?: string;
  metricType: 'new' | 'active';
  count: number;
}

export default function UserDrilldownModal({
  isOpen,
  onClose,
  title,
  subtitle,
  dateStr,
  dateIso,
  metricType,
  count,
}: UserDrilldownModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [planFilter, setPlanFilter] = useState<'All' | 'Studio Pro' | 'Free Starter' | 'Elite Annual'>('All');
  const [shops, setShops] = useState<BackendShopRecord[]>([]);

  useEffect(() => {
    if (isOpen) {
      fetchShops().then(setShops);
    }
  }, [isOpen]);

  const users: UserDrilldownRecord[] = useMemo(() => {
    if (!isOpen) return [];
    const matchingShops = shops.filter((s) => {
      const shopDate = (s.registeredDateIso || '').slice(0, 10);
      if (dateIso) {
        if (metricType === 'active') {
          return shopDate <= dateIso.slice(0, 10) && s.activityToday === 'Active';
        }
        return shopDate === dateIso.slice(0, 10);
      }
      if (dateStr) {
        return s.registeredDate === dateStr;
      }
      return true;
    });

    return matchingShops.map((s) => ({
      id: s.id,
      studioName: s.shop || s.businessName || s.name,
      ownerName: s.ownerName || s.name,
      phone: s.phone,
      city: s.city || s.location,
      state: s.state || 'India',
      timestamp: s.registeredDate,
      plan: s.plan === 'Pro Plan' ? 'Studio Pro' : 'Free Starter',
      lastAction: `${s.totalOrders} orders · ${s.totalCustomers} clients · ${s.totalRevenue} GMV`,
      device: s.platform === 'iOS' ? 'iOS App v1.0' : 'Android App v1.0',
    }));
  }, [isOpen, shops, dateIso, dateStr, metricType]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        u.studioName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.ownerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.phone.includes(searchTerm) ||
        u.city.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesPlan = planFilter === 'All' || u.plan === planFilter;
      return matchesSearch && matchesPlan;
    });
  }, [users, searchTerm, planFilter]);

  if (!isOpen) return null;

  const handleExportCSV = () => {
    const headers = ['Studio Name,Owner Name,Phone,City,State,Plan,Last Timestamp,Last Action,Device'];
    const rows = filteredUsers.map(
      (u) =>
        `"${u.studioName}","${u.ownerName}","${u.phone}","${u.city}","${u.state}","${u.plan}","${u.timestamp}","${u.lastAction}","${u.device}"`
    );
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shilpi-${metricType}-users-${dateStr.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        className="bg-white rounded-3xl w-full max-w-5xl shadow-2xl border border-black/[0.16] flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-black/[0.16] flex items-center justify-between gap-4 bg-gradient-to-r from-[#faf8f9] to-white">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs px-2 py-0.5 rounded-full bg-[#e8276b]/10 text-[#e8276b] font-bold">
                {count.toLocaleString()} Users
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#121214] truncate">
              {title}
            </h2>
            <p className="text-xs text-[#71717a] mt-0.5">{subtitle}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#121214] bg-white border border-black/[0.18] rounded-xl hover:border-[#e8276b]/40 hover:bg-[#faf8f9] transition-all shadow-sm"
            >
              <Download className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#71717a] hover:text-[#121214] hover:bg-black/[0.05] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="px-6 py-3.5 border-b border-black/[0.16] bg-[#faf8f9]/70 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-[#71717a] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search studio, owner, phone, city..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-black/[0.18] rounded-xl text-[#121214] placeholder-[#71717a] focus:outline-none focus:border-[#e8276b] transition-all"
            />
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
            {(['All', 'Studio Pro', 'Free Starter', 'Elite Annual'] as const).map((plan) => (
              <button
                key={plan}
                type="button"
                onClick={() => setPlanFilter(plan)}
                className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                  planFilter === plan
                    ? 'bg-[#121214] text-white shadow-sm'
                    : 'bg-white text-[#71717a] border border-black/[0.16] hover:text-[#121214]'
                }`}
              >
                {plan}
              </button>
            ))}
          </div>
        </div>

        {/* User Table List */}
        <div className="flex-1 overflow-y-auto">
          {filteredUsers.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#71717a]">
              No users found matching your search query.
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#faf8f9] border-b border-black/[0.16] text-[#71717a] font-bold text-[11px] uppercase tracking-wider z-10">
                <tr>
                  <th className="py-3 px-6">Studio & Owner</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Last Activity</th>
                  <th className="py-3 px-6">Timestamp / Device</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.12]">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-[#faf8f9]/80 transition-colors group">
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#ff4f76] to-[#e8276b] text-white flex items-center justify-center font-black text-xs shrink-0 shadow-sm shadow-[#e8276b]/20">
                          {user.studioName.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[#121214] group-hover:text-[#e8276b] transition-colors truncate">
                            {user.studioName}
                          </div>
                          <div className="text-[11px] text-[#71717a] truncate">{user.ownerName}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-[#121214]">
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-[#e8276b]" />
                        <span>{user.phone}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-[#71717a]">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3 h-3 text-[#71717a] shrink-0" />
                        <span className="truncate">
                          {user.city}, {user.state}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                          user.plan === 'Studio Pro'
                            ? 'bg-[#e8276b]/10 text-[#e8276b] border border-[#e8276b]/20'
                            : user.plan === 'Elite Annual'
                            ? 'bg-black/[0.04] text-[#121214] border border-black/[0.12]'
                            : 'bg-black/[0.04] text-[#71717a] border border-black/[0.16]'
                        }`}
                      >
                        {user.plan === 'Studio Pro' && <Sparkles className="w-2.5 h-2.5 text-[#e8276b]" />}
                        {user.plan === 'Elite Annual' && <Zap className="w-2.5 h-2.5 text-[#121214]" />}
                        {user.plan}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="text-[#121214] font-medium truncate" title={user.lastAction}>
                        {user.lastAction}
                      </div>
                    </td>

                    <td className="py-3.5 px-6 whitespace-nowrap">
                      <div className="text-[#121214] font-medium">{user.timestamp}</div>
                      <div className="text-[10px] text-[#71717a]">{user.device}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-black/[0.16] bg-[#faf8f9] flex items-center justify-between text-xs text-[#71717a]">
          <span>
            Showing <strong className="text-[#121214]">{filteredUsers.length}</strong> of{' '}
            <strong className="text-[#121214]">{count.toLocaleString()}</strong> user identities in cohort
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#121214] text-white font-bold rounded-xl text-xs hover:bg-black transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
