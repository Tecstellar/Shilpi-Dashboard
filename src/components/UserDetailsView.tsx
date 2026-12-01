import React, { useState, useMemo, useEffect } from 'react';
import { fetchShops } from '@/lib/api';
import {
  Users,
  Search,
  Filter,
  Download,
  Edit3,
  Trash2,
  CheckCircle2,
  IndianRupee,
  Smartphone,
  Crown,
  Sparkles,
  Layers,
  MapPin,
  Phone,
  X,
  Save,
} from 'lucide-react';

export interface UserDetailRecord {
  id: string;
  shopId: string;
  shopName: string;
  phoneNumber: string;
  version: string;
  city: string;
  status: 'Free Plan' | 'Pro Plan';
  freeOrdersDone: number;
  freeOrdersLimit: number;
  earned: string;
  taps: number;
  subscribed: string; // e.g. 'Active (15 Oct 2026)' or 'Not Subscribed'
}

export const UserDetailsView: React.FC = () => {
  const [users, setUsers] = useState<UserDetailRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Free Plan' | 'Pro Plan'>('All');
  const [notice, setNotice] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchShops().then((backendShops) => {
      const mapped: UserDetailRecord[] = (backendShops || []).map((s) => {
        const bookings = s.totalBookings ?? s.totalOrders ?? 0;
        const realRev = s.totalRevenueINR ?? s.totalRevenueNumeric ?? 0;
        return {
          id: s.id,
          shopId: `SHP-${s.id.slice(0, 4).toUpperCase()}`,
          shopName: s.businessName || s.ownerName || s.shop || 'Shilpi Studio',
          phoneNumber: s.phone,
          version: 'v1.0.0',
          city: s.city || '—',
          status: s.subscriptionTier === 'PRO' ? 'Pro Plan' : 'Free Plan',
          freeOrdersDone: bookings,
          freeOrdersLimit: 100,
          earned: `₹${realRev.toLocaleString('en-IN')}`,
          taps: bookings,
          subscribed: s.subscriptionTier === 'PRO' ? 'Active Pro' : 'Free Active (100 Quota)',
        };
      });
      setUsers(mapped);
      setLoading(false);
    });
  }, []);

  // Editing modal state
  const [editingUser, setEditingUser] = useState<UserDetailRecord | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Filtered list
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (statusFilter !== 'All' && u.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesShop = u.shopName.toLowerCase().includes(q);
        const matchesPhone = u.phoneNumber.includes(q);
        const matchesId = u.shopId.toLowerCase().includes(q);
        const matchesCity = u.city.toLowerCase().includes(q);
        if (!matchesShop && !matchesPhone && !matchesId && !matchesCity) return false;
      }
      return true;
    });
  }, [users, statusFilter, searchQuery]);

  // Four KPI Cards: Total Users, Active Free Plans, Total Earnings, Average App Taps
  const kpis = useMemo(() => {
    const totalUsers = users.length;
    const activeFreePlans = users.filter((u) => u.status === 'Free Plan').length;
    const totalEarnedNumeric = users.reduce((acc, u) => {
      const num = parseInt(u.earned.replace(/[^0-9]/g, ''), 10) || 0;
      return acc + num;
    }, 0);
    const totalEarnings = `₹${totalEarnedNumeric.toLocaleString('en-IN')}`;
    const totalTaps = users.reduce((acc, u) => acc + u.taps, 0);
    const avgTaps = Math.round(totalTaps / (totalUsers || 1));

    return {
      totalUsers,
      activeFreePlans,
      totalEarnings,
      avgTaps,
    };
  }, [users]);

  // Handle Edit Save
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? editingUser : u)));
    setNotice(`Shop details for ${editingUser.shopName} updated successfully.`);
    setEditingUser(null);
    setTimeout(() => setNotice(''), 3000);
  };

  // Handle Delete
  const handleDeleteUser = (id: string, name: string) => {
    setUsers((prev) => prev.filter((u) => u.id !== id));
    setDeleteConfirmId(null);
    setNotice(`User record for ${name} deleted successfully.`);
    setTimeout(() => setNotice(''), 3000);
  };

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* 1. Header & Controls */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#e8276b] animate-pulse" />
              <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
                User Details
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/30 text-[10px] font-extrabold uppercase tracking-wider">
                Merchant Accounts
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#71717a] mt-1">
              Complete merchant profile repository, client app versions, quota usage, recorded earnings, and administrative controls.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNotice('Exporting user details directory to CSV...');
                setTimeout(() => setNotice(''), 3000);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] via-[#e8276b] to-[#b80f4b] rounded-xl shadow-sm shadow-[#e8276b]/20 hover:opacity-95 transition-all"
            >
              <Download className="w-3.5 h-3.5 text-white" />
              <span>Export Users</span>
            </button>
          </div>
        </div>

        {/* Filter Row */}
        <div className="pt-3 border-t border-black/[0.16] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16] text-xs">
              <Filter className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="font-medium text-[#71717a]">Status:</span>
              <select
                aria-label="Filter by Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-transparent font-bold text-[#121214] outline-none cursor-pointer"
              >
                <option value="All">All Plans</option>
                <option value="Free Plan">Free Plan</option>
                <option value="Pro Plan">Pro Plan</option>
              </select>
            </div>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search shop, phone, ID, city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] focus:bg-white transition-all text-[#121214]"
            />
          </div>
        </div>

        {notice && (
          <div className="p-2.5 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {/* 2. Four KPI Cards: Total Users, Active Free Plans, Total Earnings, Average App Taps */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Users */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider">
              Total Users
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.totalUsers}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Registered salon accounts</div>
        </div>

        {/* Active Free Plans */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Active Free Plans
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <Layers className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.activeFreePlans}</div>
          <div className="text-[11px] text-[#e8276b]/80 mt-1">Under 100 free orders</div>
        </div>

        {/* Total Earnings */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Total Earnings
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <IndianRupee className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.totalEarnings}</div>
          <div className="text-[11px] text-[#e8276b]/80 mt-1">Merchant recorded GMV</div>
        </div>

        {/* Average App Taps */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Average App Taps
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <Smartphone className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.avgTaps.toLocaleString()}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Interactions per shop</div>
        </div>
      </div>

      {/* 3. Table: Shop ID, Shop Name, Phone Number, Version, City, Status, Free Orders Progress, Earned, Taps, Subscribed, Actions */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Merchant Account Registry
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {filteredUsers.length} accounts
            </span>
          </div>
          <span className="text-xs text-[#71717a]">
            Manage client profiles, quota progress & subscription states
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#71717a] border-b border-black/[0.16]">
              <tr>
                <th className="px-4 py-3 font-bold">Shop ID</th>
                <th className="px-4 py-3 font-bold">Shop Name</th>
                <th className="px-4 py-3 font-bold">Phone Number</th>
                <th className="px-4 py-3 font-bold">Version</th>
                <th className="px-4 py-3 font-bold">City</th>
                <th className="px-4 py-3 font-bold text-center">Status</th>
                <th className="px-4 py-3 font-bold min-w-[150px]">Free Orders Progress</th>
                <th className="px-4 py-3 font-bold">Earned</th>
                <th className="px-4 py-3 font-bold text-center">Taps</th>
                <th className="px-4 py-3 font-bold">Subscribed</th>
                <th className="px-4 py-3 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {filteredUsers.map((item) => {
                const percent = Math.min(100, (item.freeOrdersDone / item.freeOrdersLimit) * 100);
                const isPro = item.status === 'Pro Plan';

                return (
                  <tr key={item.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                    {/* Shop ID */}
                    <td className="px-4 py-3.5">
                      <span className="font-mono font-bold text-[#121214] bg-[#faf8f9] px-2 py-1 rounded border border-black/[0.16]">
                        {item.shopId}
                      </span>
                    </td>

                    {/* Shop Name */}
                    <td className="px-4 py-3.5 font-bold text-[#121214]">
                      {item.shopName}
                    </td>

                    {/* Phone Number */}
                    <td className="px-4 py-3.5 font-mono text-[#121214]">
                      {item.phoneNumber}
                    </td>

                    {/* Version */}
                    <td className="px-4 py-3.5 font-mono text-[#71717a]">
                      {item.version}
                    </td>

                    {/* City */}
                    <td className="px-4 py-3.5 font-medium text-[#121214]">
                      {item.city}
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          isPro
                            ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/30'
                            : 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>

                    {/* Free Orders Progress */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                        <span className={item.freeOrdersDone >= 100 ? 'text-[#a50f45]' : 'text-[#121214]'}>
                          {item.freeOrdersDone} / {item.freeOrdersLimit}
                        </span>
                        <span className="text-[#71717a] font-normal">{percent.toFixed(0)}%</span>
                      </div>
                      <div className="w-full bg-black/[0.08] rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isPro
                              ? 'bg-[#e8276b]'
                              : item.freeOrdersDone >= 100
                              ? 'bg-[#a50f45]'
                              : item.freeOrdersDone >= 50
                              ? 'bg-[#71717a]'
                              : 'bg-[#e8276b]'
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </td>

                    {/* Earned */}
                    <td className="px-4 py-3.5 font-black text-sm text-[#e8276b]">
                      {item.earned}
                    </td>

                    {/* Taps */}
                    <td className="px-4 py-3.5 text-center font-mono font-bold text-[#121214]">
                      {item.taps.toLocaleString()}
                    </td>

                    {/* Subscribed */}
                    <td className="px-4 py-3.5">
                      <span
                        className={`text-[11px] font-medium ${
                          item.subscribed.startsWith('Active')
                            ? 'text-[#e8276b] font-bold'
                            : 'text-[#71717a]'
                        }`}
                      >
                        {item.subscribed}
                      </span>
                    </td>

                    {/* Actions: Edit & Delete */}
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingUser({ ...item })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#121214] bg-white border border-black/[0.18] rounded-lg hover:border-[#e8276b]/40 hover:bg-[#faf8f9] transition-all"
                        >
                          <Edit3 className="w-3 h-3 text-[#e8276b]" />
                          <span>Edit</span>
                        </button>

                        {deleteConfirmId === item.id ? (
                          <div className="flex items-center gap-1 animate-in fade-in">
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(item.id, item.shopName)}
                              className="px-2 py-1 text-[10px] font-bold text-white bg-[#a50f45] rounded-lg hover:bg-[#a50f45]"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="px-1.5 py-1 text-[10px] text-[#71717a] bg-black/[0.04] rounded-lg"
                            >
                              X
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#a50f45] bg-[#ffeef4] hover:bg-[#ffe0ec] rounded-lg border border-[#e8276b]/30 transition-all"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-black/[0.16] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.16]">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#e8276b]" />
                <h3 className="text-base font-black text-[#121214]">
                  Edit Shop Account: {editingUser.shopId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 rounded-lg text-[#71717a] hover:text-[#121214]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#71717a] mb-1">Shop Name</label>
                <input
                  type="text"
                  value={editingUser.shopName}
                  onChange={(e) => setEditingUser({ ...editingUser, shopName: e.target.value })}
                  className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] font-bold text-[#121214]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#71717a] mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={editingUser.phoneNumber}
                    onChange={(e) => setEditingUser({ ...editingUser, phoneNumber: e.target.value })}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] font-mono text-[#121214]"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#71717a] mb-1">City</label>
                  <input
                    type="text"
                    value={editingUser.city}
                    onChange={(e) => setEditingUser({ ...editingUser, city: e.target.value })}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] font-bold text-[#121214]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#71717a] mb-1">Plan Tier</label>
                  <select
                    value={editingUser.status}
                    onChange={(e) => setEditingUser({ ...editingUser, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] font-bold text-[#121214]"
                  >
                    <option value="Free Plan">Free Plan</option>
                    <option value="Pro Plan">Pro Plan</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#71717a] mb-1">Orders Done</label>
                  <input
                    type="number"
                    value={editingUser.freeOrdersDone}
                    onChange={(e) => setEditingUser({ ...editingUser, freeOrdersDone: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] font-bold text-[#121214]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-black/[0.16] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 text-xs font-bold text-[#71717a] bg-black/[0.04] rounded-xl hover:bg-black/[0.08]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] to-[#e8276b] rounded-xl shadow-md hover:opacity-95"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserDetailsView;
