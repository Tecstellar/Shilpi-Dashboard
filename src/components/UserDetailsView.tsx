import React, { useState, useMemo, useEffect } from 'react';
import {
  fetchShops,
  getCachedSnapshot,
  updateShopAccount,
  deleteShopAccount,
  BackendShopRecord,
} from '@/lib/api';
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
  Layers,
  X,
  MoreVertical,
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
  subscribed: string;
}

function mapShopsToUserDetails(backendShops: BackendShopRecord[]): UserDetailRecord[] {
  return (backendShops || []).map((s) => {
    const bookings = s.totalBookings ?? s.totalOrders ?? 0;
    const realRev = s.totalRevenueINR ?? s.totalRevenueNumeric ?? 0;
    const isPro = s.subscriptionTier === 'PRO' || s.plan === 'Pro Plan';
    return {
      id: s.id,
      shopId: `SHP-${s.id.slice(0, 4).toUpperCase()}`,
      shopName: s.businessName || s.ownerName || s.shop || 'Shilpi Studio',
      phoneNumber: s.phone,
      version: 'v1.0.0',
      city: s.city || '—',
      status: isPro ? 'Pro Plan' : 'Free Plan',
      freeOrdersDone: bookings,
      freeOrdersLimit: 100,
      earned: `₹${realRev.toLocaleString('en-IN')}`,
      taps: bookings,
      subscribed: isPro ? 'Active Pro' : 'Free Active (100 Quota)',
    };
  });
}

export const UserDetailsView: React.FC = () => {
  const initialCached = getCachedSnapshot<BackendShopRecord[]>('shops');
  const [users, setUsers] = useState<UserDetailRecord[]>(() =>
    initialCached ? mapShopsToUserDetails(initialCached) : []
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Free Plan' | 'Pro Plan'>('All');
  const [notice, setNotice] = useState<string>('');
  const [loading, setLoading] = useState(!initialCached);

  // Action menu & modal states
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<UserDetailRecord | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserDetailRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchShops().then((backendShops) => {
      setUsers(mapShopsToUserDetails(backendShops || []));
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!openMenuId) return;
    const handleDocClick = () => setOpenMenuId(null);
    document.addEventListener('click', handleDocClick);
    return () => document.removeEventListener('click', handleDocClick);
  }, [openMenuId]);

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

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || savingEdit) return;
    setSavingEdit(true);

    const res = await updateShopAccount(editingUser.id, {
      businessName: editingUser.shopName.trim(),
      phone: editingUser.phoneNumber.trim(),
      city: editingUser.city.trim(),
      plan: editingUser.status,
    });

    setSavingEdit(false);
    if (!res.success) {
      setNotice(res.message || 'Failed to update studio in AWS RDS.');
      setTimeout(() => setNotice(''), 4000);
      return;
    }

    const updatedRecord: UserDetailRecord = {
      ...editingUser,
      subscribed: editingUser.status === 'Pro Plan' ? 'Active Pro' : 'Free Active (100 Quota)',
    };
    setUsers((prev) => prev.map((u) => (u.id === updatedRecord.id ? updatedRecord : u)));
    setNotice(`Updated ${editingUser.shopName} in AWS RDS database.`);
    setEditingUser(null);
    setTimeout(() => setNotice(''), 3500);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);

    const res = await deleteShopAccount(deleteTarget.id);
    setDeleting(false);

    if (!res.success) {
      setNotice(res.message || 'Failed to delete studio from AWS RDS.');
      setTimeout(() => setNotice(''), 4000);
      return;
    }

    const deletedName = deleteTarget.shopName;
    setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
    setDeleteTarget(null);
    setNotice(`Deleted ${deletedName} from AWS RDS database.`);
    setTimeout(() => setNotice(''), 3500);
  };

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* 1. Header & Controls */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
              User Details
            </h1>
            <p className="text-xs sm:text-sm text-[#71717a] mt-1">
              Merchant profile directory, app versions, quota usage, recorded earnings, and database edit or delete controls.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              const headers = 'Shop ID,Shop Name,Phone,Version,City,Status,Orders Done,Earned,Taps,Subscribed\n';
              const rows = filteredUsers
                .map(
                  (u) =>
                    `"${u.shopId}","${u.shopName}","${u.phoneNumber}","${u.version}","${u.city}","${u.status}","${u.freeOrdersDone}","${u.earned}","${u.taps}","${u.subscribed}"`
                )
                .join('\n');
              const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `Shilpi_User_Details_${new Date().toISOString().split('T')[0]}.csv`;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              setNotice('User details CSV exported successfully.');
              setTimeout(() => setNotice(''), 3000);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] via-[#e8276b] to-[#b80f4b] rounded-xl shadow-sm shadow-[#e8276b]/20 hover:opacity-95 transition-all self-start lg:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-white" />
            <span>Export Users</span>
          </button>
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

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search studio, phone, ID, city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] focus:bg-white transition-all text-[#121214]"
            />
          </div>
        </div>

        {notice && (
          <div className="p-2.5 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {/* 2. Four KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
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
          <div className="text-[11px] text-[#71717a] mt-1">Registered studio accounts</div>
        </div>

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
          <div className="text-[11px] text-[#71717a] mt-1">Interactions per studio</div>
        </div>
      </div>

      {/* 3. Table */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-visible">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Beauty Studio Account Registry
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {filteredUsers.length} accounts
            </span>
          </div>
          <span className="text-xs text-[#71717a]">
            Manage studio profiles, quota progress & database controls
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#27272a] border-b border-black/[0.16]">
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
            <tbody className="divide-y divide-black/[0.12] tabular-nums">
              {loading && filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-xs text-[#71717a]">
                    Loading studio accounts...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-xs text-[#71717a]">
                    No studio accounts match current filters.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((item) => {
                  const percent = Math.min(100, (item.freeOrdersDone / item.freeOrdersLimit) * 100);
                  const isPro = item.status === 'Pro Plan';

                  return (
                    <tr key={item.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                      <td className="px-4 py-3.5">
                        <span className="font-mono font-bold text-[#121214] bg-[#faf8f9] px-2 py-1 rounded border border-black/[0.16]">
                          {item.shopId}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-bold text-[#121214]">{item.shopName}</td>

                      <td className="px-4 py-3.5 font-mono text-[#121214]">{item.phoneNumber}</td>

                      <td className="px-4 py-3.5 font-mono text-[#71717a]">{item.version}</td>

                      <td className="px-4 py-3.5 font-medium text-[#121214]">{item.city}</td>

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

                      <td className="px-4 py-3.5 font-black text-sm text-[#e8276b]">{item.earned}</td>

                      <td className="px-4 py-3.5 text-center font-mono font-bold text-[#121214]">
                        {item.taps.toLocaleString()}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`text-[11px] font-medium ${
                            item.subscribed.startsWith('Active') ? 'text-[#e8276b] font-bold' : 'text-[#71717a]'
                          }`}
                        >
                          {item.subscribed}
                        </span>
                      </td>

                      {/* Three-dot Actions Menu */}
                      <td className="px-4 py-3.5 text-right relative">
                        <button
                          type="button"
                          aria-label={`Actions for ${item.shopName}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId((prev) => (prev === item.id ? null : item.id));
                          }}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-black/[0.16] bg-white hover:bg-[#faf8f9] text-[#121214] transition-colors"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {openMenuId === item.id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-4 top-11 z-30 w-36 bg-white rounded-xl border border-black/[0.16] shadow-lg py-1 text-left"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setEditingUser({ ...item });
                              }}
                              className="w-full px-3.5 py-2 text-xs font-semibold text-[#121214] hover:bg-[#ffeef4] hover:text-[#e8276b] flex items-center gap-2 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#e8276b]" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setDeleteTarget(item);
                              }}
                              className="w-full px-3.5 py-2 text-xs font-semibold text-[#a50f45] hover:bg-[#ffeef4] flex items-center gap-2 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Studio Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-black/[0.16] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.16]">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#e8276b]" />
                <h3 className="text-base font-black text-[#121214]">
                  Edit Studio Account: {editingUser.shopId}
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

              <div>
                <label className="block font-bold text-[#71717a] mb-1">Plan Tier</label>
                <select
                  value={editingUser.status}
                  onChange={(e) => setEditingUser({ ...editingUser, status: e.target.value as 'Free Plan' | 'Pro Plan' })}
                  className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] font-bold text-[#121214]"
                >
                  <option value="Free Plan">Free Plan</option>
                  <option value="Pro Plan">Pro Plan</option>
                </select>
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
                  disabled={savingEdit}
                  className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] to-[#e8276b] disabled:opacity-60 rounded-xl shadow-md hover:opacity-95"
                >
                  {savingEdit ? 'Saving to RDS...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-black/[0.16] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-black/[0.16]">
              <h3 className="text-base font-black text-[#a50f45]">Delete Studio Account</h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-1 rounded-lg text-[#71717a] hover:text-[#121214]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#27272a] leading-relaxed">
              Are you sure you want to delete <strong className="text-[#121214]">{deleteTarget.shopName}</strong> ({deleteTarget.shopId}) from the database? This will log the removal and remove the account from AWS RDS.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-bold text-[#71717a] bg-black/[0.04] rounded-xl hover:bg-black/[0.08]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-[#a50f45] hover:bg-[#8d0c3a] disabled:opacity-60 rounded-xl"
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserDetailsView;
