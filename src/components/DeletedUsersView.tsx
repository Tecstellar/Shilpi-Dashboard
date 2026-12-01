import React, { useState, useMemo, useEffect } from 'react';
import { fetchDeletedUsers, BackendDeletedUser } from '@/lib/api';
import {
  Trash2,
  UserX,
  ShieldAlert,
  Crown,
  Calendar,
  Search,
  Download,
  Filter,
  CheckCircle2,
  Building2,
  MapPin,
  Smartphone,
  Phone,
  Sparkles,
  ArrowUpDown,
} from 'lucide-react';

interface DeletedUserRecord {
  id: string;
  shopName: string;
  ownerName: string;
  phone: string;
  city: string;
  state: string;
  signedUpDate: string;
  deletedDate: string;
  isPremium: boolean;
  planName: 'Pro Plan' | 'Free Plan';
  deletedBy: 'Self (App Settings)' | 'Admin (Super Admin)' | 'Admin (Ops Policy)';
  daysAgo: number;
  reason: string;
}

export const DeletedUsersView: React.FC = () => {
  const [selectedRange, setSelectedRange] = useState<'7days' | '30days' | '90days' | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportNotice, setExportNotice] = useState<string>('');
  const [deletedUsers, setDeletedUsers] = useState<DeletedUserRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchDeletedUsers().then((rows: BackendDeletedUser[]) => {
      setDeletedUsers(rows || []);
      setLoading(false);
    });
  }, []);

  // Filtered dataset
  const filteredUsers = useMemo(() => {
    return deletedUsers.filter((user) => {
      // Range filter
      if (selectedRange === '7days' && user.daysAgo > 7) return false;
      if (selectedRange === '30days' && user.daysAgo > 30) return false;
      if (selectedRange === '90days' && user.daysAgo > 90) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesShop = user.shopName.toLowerCase().includes(q);
        const matchesPhone = user.phone.includes(q);
        const matchesCity = user.city.toLowerCase().includes(q);
        const matchesOwner = user.ownerName.toLowerCase().includes(q);
        if (!matchesShop && !matchesPhone && !matchesCity && !matchesOwner) return false;
      }

      return true;
    });
  }, [deletedUsers, selectedRange, searchQuery]);

  // Aggregate KPI Calculations: Deleted, Self Deleted, Admin Deleted, Premium Deleted
  const kpis = useMemo(() => {
    const totalDeleted = filteredUsers.length;
    const selfDeleted = filteredUsers.filter((u) => u.deletedBy.startsWith('Self')).length;
    const adminDeleted = filteredUsers.filter((u) => u.deletedBy.startsWith('Admin')).length;
    const premiumDeleted = filteredUsers.filter((u) => u.isPremium).length;

    return {
      totalDeleted,
      selfDeleted,
      adminDeleted,
      premiumDeleted,
    };
  }, [filteredUsers]);

  // Handle Export CSV
  const handleExportCSV = () => {
    setExportNotice('Exporting Deleted Users ledger to CSV...');
    setTimeout(() => {
      const headers = 'Shop Name,Owner,Phone,City,State,Signed Up,Deleted,Premium,Plan,Deleted By,Reason\n';
      const rows = filteredUsers
        .map(
          (u) =>
            `"${u.shopName}","${u.ownerName}","${u.phone}","${u.city}","${u.state}","${u.signedUpDate}","${u.deletedDate}","${u.isPremium ? 'Yes' : 'No'}","${u.planName}","${u.deletedBy}","${u.reason}"`
        )
        .join('\n');
      const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Shilpi_Deleted_Users_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setExportNotice('Deleted users export complete!');
      setTimeout(() => setExportNotice(''), 3000);
    }, 500);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header & Controls */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#a50f45]" />
              <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
                Deleted Users
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ffeef4] text-[#a50f45] border border-[#e8276b]/30 text-[10px] font-extrabold uppercase tracking-wider">
                Account Erasures & Churn Audit
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#71717a] mt-1">
              Historical ledger of shop accounts removed voluntarily by merchants or terminated via administrator oversight.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] via-[#e8276b] to-[#b80f4b] rounded-xl shadow-sm shadow-[#e8276b]/20 hover:opacity-95 transition-all active:scale-95"
          >
            <Download className="w-3.5 h-3.5 text-white" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Range Slider / Segmented Controls (7 days, 30 days, 90 days, All Loaded) */}
        <div className="pt-3 border-t border-black/[0.16] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-[#faf8f9] p-1 rounded-xl border border-black/[0.16] text-xs">
            <span className="text-[11px] font-bold text-[#71717a] px-2 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#e8276b]" /> Time Range:
            </span>
            <button
              type="button"
              onClick={() => setSelectedRange('7days')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                selectedRange === '7days'
                  ? 'bg-white text-[#121214] shadow-sm'
                  : 'text-[#71717a] hover:text-[#121214]'
              }`}
            >
              7 days
            </button>
            <button
              type="button"
              onClick={() => setSelectedRange('30days')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                selectedRange === '30days'
                  ? 'bg-white text-[#121214] shadow-sm'
                  : 'text-[#71717a] hover:text-[#121214]'
              }`}
            >
              30 days
            </button>
            <button
              type="button"
              onClick={() => setSelectedRange('90days')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                selectedRange === '90days'
                  ? 'bg-white text-[#121214] shadow-sm'
                  : 'text-[#71717a] hover:text-[#121214]'
              }`}
            >
              90 days
            </button>
            <button
              type="button"
              onClick={() => setSelectedRange('all')}
              className={`px-3 py-1 rounded-lg font-bold transition-all ${
                selectedRange === 'all'
                  ? 'bg-white text-[#121214] shadow-sm'
                  : 'text-[#71717a] hover:text-[#121214]'
              }`}
            >
              All Loaded
            </button>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search shop, phone, city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] focus:bg-white transition-all text-[#121214]"
            />
          </div>
        </div>

        {exportNotice && (
          <div className="p-2.5 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}
      </div>

      {/* 2. Four KPI Cards: Deleted, Self Deleted, Admin Deleted, Premium Deleted */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Deleted */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider">
              Deleted
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <Trash2 className="w-3.5 h-3.5 text-[#121214]" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.totalDeleted}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Total account erasures</div>
        </div>

        {/* Self Deleted */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Self Deleted
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <UserX className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.selfDeleted}</div>
          <div className="text-[11px] text-[#e8276b]/80 mt-1">
            {kpis.totalDeleted > 0 ? `${((kpis.selfDeleted / kpis.totalDeleted) * 100).toFixed(1)}% via app settings` : '0%'}
          </div>
        </div>

        {/* Admin Deleted */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#121214] uppercase tracking-wider">
              Admin Deleted
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <ShieldAlert className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.adminDeleted}</div>
          <div className="text-[11px] text-[#121214]/80 mt-1">
            {kpis.totalDeleted > 0 ? `${((kpis.adminDeleted / kpis.totalDeleted) * 100).toFixed(1)}% via Ops console` : '0%'}
          </div>
        </div>

        {/* Premium Deleted */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#a50f45] uppercase tracking-wider">
              Premium Deleted
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#a50f45] flex items-center justify-center">
              <Crown className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#a50f45]">{kpis.premiumDeleted}</div>
          <div className="text-[11px] text-[#a50f45]/80 mt-1">
            {kpis.totalDeleted > 0 ? `${((kpis.premiumDeleted / kpis.totalDeleted) * 100).toFixed(1)}% churned subscribers` : '0%'}
          </div>
        </div>
      </div>

      {/* 3. Table: Shop Name, Phone, City, Signed Up, Deleted, Premium, Deleted By */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-[#a50f45]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Deleted Accounts Registry
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {filteredUsers.length} entries
            </span>
          </div>
          <span className="text-xs text-[#71717a]">
            Records retain deletion audit compliance metadata
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#71717a] border-b border-black/[0.16]">
              <tr>
                <th className="px-4 py-3 font-bold">Shop Name</th>
                <th className="px-4 py-3 font-bold">Phone</th>
                <th className="px-4 py-3 font-bold">City</th>
                <th className="px-4 py-3 font-bold">Signed Up</th>
                <th className="px-4 py-3 font-bold">Deleted</th>
                <th className="px-4 py-3 font-bold text-center">Premium</th>
                <th className="px-4 py-3 font-bold">Deleted By</th>
                <th className="px-4 py-3 font-bold min-w-[200px]">Reason / Audit Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-xs text-[#71717a]">
                    No deleted accounts found matching your selected criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                    {/* Shop Name */}
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[#121214]">{user.shopName}</div>
                      <div className="text-[11px] text-[#71717a]">Owner: {user.ownerName}</div>
                    </td>

                    {/* Phone */}
                    <td className="px-4 py-3.5 font-mono text-[#121214]">
                      {user.phone}
                    </td>

                    {/* City */}
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-[#121214]">{user.city}</div>
                      <div className="text-[11px] text-[#71717a]">{user.state}</div>
                    </td>

                    {/* Signed Up */}
                    <td className="px-4 py-3.5 text-[#71717a]">
                      {user.signedUpDate}
                    </td>

                    {/* Deleted */}
                    <td className="px-4 py-3.5 font-bold text-[#a50f45]">
                      {user.deletedDate}
                    </td>

                    {/* Premium */}
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          user.isPremium
                            ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/30'
                            : 'bg-black/[0.04] text-[#71717a] border-black/[0.16]'
                        }`}
                      >
                        {user.isPremium ? 'Yes (Pro)' : 'No (Free)'}
                      </span>
                    </td>

                    {/* Deleted By */}
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                          user.deletedBy.startsWith('Self')
                            ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                            : 'bg-black/[0.04] text-[#121214] border-black/[0.12]'
                        }`}
                      >
                        {user.deletedBy}
                      </span>
                    </td>

                    {/* Reason */}
                    <td className="px-4 py-3.5 text-[11px] text-[#71717a] max-w-xs truncate">
                      {user.reason}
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

export default DeletedUsersView;
