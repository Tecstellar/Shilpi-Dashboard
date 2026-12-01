import React, { useState, useMemo, useEffect } from 'react';
import {
  UserX,
  Clock,
  AlertTriangle,
  ShieldAlert,
  ShieldBan,
  Download,
  Trash2,
  Search,
  Filter,
  CheckCircle2,
  Calendar,
  Smartphone,
  Send,
  RefreshCw,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';
import { fetchIncompleteSignups, deleteIncompleteSignup, BackendIncompleteSignup } from '@/lib/api';

export type IncompleteSignupStatus = 'Pending OTP' | 'Expired' | 'Wrong OTP' | 'Blocked';

export interface IncompleteSignupRecord {
  id: string;
  phone: string;
  status: IncompleteSignupStatus;
  otpSentCount: number;
  lastOtpSentAt: string;
  expiredAttempts: number;
  session: {
    sessionId: string;
    ipAddress: string;
    device: string;
    os: string;
    city: string;
    carrier: string;
  };
  daysAgo: number; // for time range filter (7, 30, 90, etc.)
  registeredAttemptAt: string;
}

export const IncompleteSignupsView: React.FC = () => {
  const [records, setRecords] = useState<IncompleteSignupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTimeRange, setSelectedTimeRange] = useState<'7days' | '30days' | '90days' | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<'All' | IncompleteSignupStatus>('All');
  const [searchPhone, setSearchPhone] = useState('');
  const [feedbackNotice, setFeedbackNotice] = useState<string>('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const loadRealOtps = async () => {
    setLoading(true);
    const realOtps = await fetchIncompleteSignups();
    const mapped: IncompleteSignupRecord[] = (realOtps || []).map((otp) => ({
      id: otp.id,
      phone: otp.phone,
      status: otp.status,
      otpSentCount: otp.otpSentCount,
      lastOtpSentAt: otp.lastOtpSentAt,
      expiredAttempts: otp.expiredAttempts,
      session: otp.session,
      daysAgo: otp.daysAgo,
      registeredAttemptAt: otp.registeredAttemptAt,
    }));
    setRecords(mapped);
    setLoading(false);
  };

  useEffect(() => {
    loadRealOtps();
  }, []);

  // Filtered dataset
  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      // Time range filter
      if (selectedTimeRange === '7days' && rec.daysAgo > 7) return false;
      if (selectedTimeRange === '30days' && rec.daysAgo > 30) return false;
      if (selectedTimeRange === '90days' && rec.daysAgo > 90) return false;

      // Status filter
      if (selectedStatus !== 'All' && rec.status !== selectedStatus) return false;

      // Search phone / session
      if (searchPhone.trim()) {
        const query = searchPhone.toLowerCase();
        const matchesPhone = rec.phone.includes(query);
        const matchesCity = rec.session.city.toLowerCase().includes(query);
        const matchesSession = rec.session.sessionId.toLowerCase().includes(query);
        if (!matchesPhone && !matchesCity && !matchesSession) return false;
      }

      return true;
    });
  }, [records, selectedTimeRange, selectedStatus, searchPhone]);

  // Aggregate KPI Cards: Incomplete, Pending OTP, Expired, Wrong OTP, Blocked
  const kpis = useMemo(() => {
    const totalIncomplete = filteredRecords.length;
    const pendingOtp = filteredRecords.filter((r) => r.status === 'Pending OTP').length;
    const expired = filteredRecords.filter((r) => r.status === 'Expired').length;
    const wrongOtp = filteredRecords.filter((r) => r.status === 'Wrong OTP').length;
    const blocked = filteredRecords.filter((r) => r.status === 'Blocked').length;

    return {
      totalIncomplete,
      pendingOtp,
      expired,
      wrongOtp,
      blocked,
    };
  }, [filteredRecords]);

  // Handle Export CSV
  const handleExportCSV = () => {
    setFeedbackNotice('Exporting Incomplete Signup records to CSV...');
    setTimeout(() => {
      const headers = 'Phone,Status,OTP Sent Count,Last OTP Sent,Expired Attempts,Session ID,IP Address,Device,OS,City,Carrier,Registered Attempt\n';
      const rows = filteredRecords
        .map(
          (r) =>
            `"${r.phone}","${r.status}","${r.otpSentCount}","${r.lastOtpSentAt}","${r.expiredAttempts}","${r.session.sessionId}","${r.session.ipAddress}","${r.session.device}","${r.session.os}","${r.session.city}","${r.session.carrier}","${r.registeredAttemptAt}"`
        )
        .join('\n');
      const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Shilpi_Incomplete_Signups_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setFeedbackNotice('Incomplete Signups CSV exported successfully!');
      setTimeout(() => setFeedbackNotice(''), 3000);
    }, 500);
  };

  // Handle Delete Record
  const handleDeleteRecord = async (id: string, phone: string) => {
    await deleteIncompleteSignup(id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
    setDeleteTargetId(null);
    setFeedbackNotice(`Record for ${phone} has been deleted from live backend database.`);
    setTimeout(() => setFeedbackNotice(''), 3500);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header & Controls */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#71717a] animate-pulse" />
              <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
                Incomplete Signups
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-black/[0.04] text-[#121214] border border-black/[0.12] text-[10px] font-extrabold uppercase tracking-wider">
                Funnel Recovery
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#71717a] mt-1">
              Users who initiated phone authentication but dropped off during OTP verification or session expiry.
            </p>
          </div>

          {/* Export CSV Button */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] via-[#e8276b] to-[#b80f4b] rounded-xl shadow-sm shadow-[#e8276b]/20 hover:opacity-95 transition-all active:scale-95"
            >
              <Download className="w-3.5 h-3.5 text-white" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Filter Controls: Slider / Segmented Pills (7 days, 30 days, 90 days, All Loaded) + All Status Filter */}
        <div className="pt-3 border-t border-black/[0.16] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            {/* Time Range Slider / Segmented Pills */}
            <div className="flex items-center gap-1 bg-[#faf8f9] p-1 rounded-xl border border-black/[0.16] text-xs">
              <span className="text-[11px] font-bold text-[#71717a] px-2 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-[#e8276b]" /> Range:
              </span>
              <button
                type="button"
                onClick={() => setSelectedTimeRange('7days')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  selectedTimeRange === '7days'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                7 days
              </button>
              <button
                type="button"
                onClick={() => setSelectedTimeRange('30days')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  selectedTimeRange === '30days'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                30 days
              </button>
              <button
                type="button"
                onClick={() => setSelectedTimeRange('90days')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  selectedTimeRange === '90days'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                90 days
              </button>
              <button
                type="button"
                onClick={() => setSelectedTimeRange('all')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  selectedTimeRange === 'all'
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                All Loaded
              </button>
            </div>

            {/* Status Dropdown Filter */}
            <div className="flex items-center gap-2 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16]">
              <Filter className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="text-xs font-medium text-[#71717a]">Status:</span>
              <select
                aria-label="Filter by Signup Dropoff Status"
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as any)}
                className="bg-transparent text-xs font-bold text-[#121214] outline-none cursor-pointer"
              >
                <option value="All">All Status</option>
                <option value="Pending OTP">Pending OTP</option>
                <option value="Expired">Expired</option>
                <option value="Wrong OTP">Wrong OTP</option>
                <option value="Blocked">Blocked</option>
              </select>
            </div>
          </div>

          {/* Phone Search */}
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search phone number or city..."
              value={searchPhone}
              onChange={(e) => setSearchPhone(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#faf8f9] border border-black/[0.16] rounded-xl outline-none focus:border-[#e8276b] focus:bg-white transition-all text-[#121214]"
            />
          </div>
        </div>

        {feedbackNotice && (
          <div className="p-2.5 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
            <span>{feedbackNotice}</span>
          </div>
        )}
      </div>

      {/* 2. KPI Cards: Incomplete, Pending OTP, Expired, Wrong OTP, Blocked */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Incomplete */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider">
              Incomplete
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <UserX className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.totalIncomplete}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Total dropped registrations</div>
        </div>

        {/* Pending OTP */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Pending OTP
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.pendingOtp}</div>
          <div className="text-[11px] text-[#e8276b]/80 mt-1">Awaiting 6-digit input</div>
        </div>

        {/* Expired */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#121214] uppercase tracking-wider">
              Expired
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.expired}</div>
          <div className="text-[11px] text-[#121214]/80 mt-1">Timed out (120s limit)</div>
        </div>

        {/* Wrong OTP */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#a50f45] uppercase tracking-wider">
              Wrong OTP
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#a50f45] flex items-center justify-center">
              <ShieldAlert className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#a50f45]">{kpis.wrongOtp}</div>
          <div className="text-[11px] text-[#a50f45]/80 mt-1">Failed code verification</div>
        </div>

        {/* Blocked */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#121214] uppercase tracking-wider">
              Blocked
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <ShieldBan className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.blocked}</div>
          <div className="text-[11px] text-[#121214]/80 mt-1">Rate limit / Fraud prevention</div>
        </div>
      </div>

      {/* 3. Table: Phone, Status, OTP Sent, Expired Attempts, Session, Action */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <UserX className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Incomplete Registrations Directory
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {filteredRecords.length} records
            </span>
          </div>
          <span className="text-xs text-[#71717a]">
            Review dropoff reasons, session traces & clear obsolete attempts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#71717a] border-b border-black/[0.16]">
              <tr>
                <th className="px-4 py-3 font-bold">Phone</th>
                <th className="px-4 py-3 font-bold text-center">Status</th>
                <th className="px-4 py-3 font-bold">OTP Sent</th>
                <th className="px-4 py-3 font-bold text-center">Expired Attempts</th>
                <th className="px-4 py-3 font-bold">Session & Diagnostics</th>
                <th className="px-4 py-3 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-xs text-[#71717a]">
                    No incomplete signup records match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((item) => (
                  <tr key={item.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                    {/* Phone */}
                    <td className="px-4 py-3.5">
                      <div className="font-mono font-bold text-[#121214]">{item.phone}</div>
                      <div className="text-[11px] text-[#71717a]">{item.registeredAttemptAt}</div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          item.status === 'Pending OTP'
                            ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                            : item.status === 'Expired'
                            ? 'bg-black/[0.04] text-[#121214] border-black/[0.12]'
                            : item.status === 'Wrong OTP'
                            ? 'bg-[#ffeef4] text-[#a50f45] border-[#e8276b]/30'
                            : 'bg-black/[0.04] text-[#121214] border-black/[0.18]'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>

                    {/* OTP Sent */}
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[#121214]">
                        {item.otpSentCount} {item.otpSentCount === 1 ? 'OTP Sent' : 'OTPs Sent'}
                      </div>
                      <div className="text-[11px] text-[#71717a] font-mono">
                        Last: {item.lastOtpSentAt}
                      </div>
                    </td>

                    {/* Expired Attempts */}
                    <td className="px-4 py-3.5 text-center font-bold text-[#71717a]">
                      <span className="px-2 py-0.5 rounded-md bg-[#faf8f9] border border-black/[0.16]">
                        {item.expiredAttempts} {item.expiredAttempts === 1 ? 'time' : 'times'}
                      </span>
                    </td>

                    {/* Session */}
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 font-medium text-[#121214]">
                        <Smartphone className="w-3.5 h-3.5 text-[#e8276b]" />
                        <span>{item.session.device} ({item.session.os})</span>
                      </div>
                      <div className="text-[11px] text-[#71717a] font-mono mt-0.5">
                        {item.session.ipAddress} · {item.session.city} · {item.session.carrier}
                      </div>
                    </td>

                    {/* Action & Delete Option */}
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {deleteTargetId === item.id ? (
                          <div className="flex items-center gap-1.5 animate-in fade-in">
                            <button
                              type="button"
                              onClick={() => handleDeleteRecord(item.id, item.phone)}
                              className="px-2.5 py-1 text-[11px] font-bold text-white bg-[#a50f45] rounded-lg hover:bg-[#a50f45] transition-colors shadow-sm"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetId(null)}
                              className="px-2 py-1 text-[11px] font-bold text-[#71717a] bg-black/[0.04] rounded-lg hover:bg-black/[0.08] transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteTargetId(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-[#a50f45] bg-[#ffeef4] hover:bg-[#ffe0ec] rounded-lg border border-[#e8276b]/30 transition-colors"
                            title="Delete this incomplete record"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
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

export default IncompleteSignupsView;
