import React, { useState, useMemo, useEffect } from 'react';
import {
  fetchFounderMetrics,
  fetchShops,
  fetchAdSpend,
  upsertAdSpend,
  BackendFounderMetrics,
} from '@/lib/api';
import {
  DollarSign,
  TrendingUp,
  Users,
  Target,
  Calendar,
  Download,
  IndianRupee,
  Filter,
  CheckCircle2,
  Plus,
} from 'lucide-react';

interface DailyAdRecord {
  id: string;
  monthKey: string;
  dateStr: string;
  dateIso: string;
  totalUsers: number;
  amountSpent: number;
  tamilNaduUsers: number;
  keralaUsers: number;
  karnatakaUsers: number;
  andhraUsers: number;
  telanganaUsers: number;
}

export default function SpendOnAdsView() {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [adData, setAdData] = useState<DailyAdRecord[]>([]);
  const [metrics, setMetrics] = useState<BackendFounderMetrics | null>(null);
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [entryDate, setEntryDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [entryAmount, setEntryAmount] = useState<string>('');
  const [savingDate, setSavingDate] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string>('');

  const loadData = async () => {
    const [m, shops, savedSpends] = await Promise.all([
      fetchFounderMetrics(),
      fetchShops(),
      fetchAdSpend(),
    ]);
    if (m) setMetrics(m);

    const byDate: Record<string, DailyAdRecord> = {};
    const ensureRow = (iso: string, label?: string) => {
      if (!byDate[iso]) {
        const dt = new Date(`${iso}T00:00:00`);
        byDate[iso] = {
          id: iso,
          monthKey: iso.slice(0, 7),
          dateStr:
            label ||
            dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          dateIso: iso,
          totalUsers: 0,
          amountSpent: 0,
          tamilNaduUsers: 0,
          keralaUsers: 0,
          karnatakaUsers: 0,
          andhraUsers: 0,
          telanganaUsers: 0,
        };
      }
    };

    (shops || []).forEach((s) => {
      const iso = (s.registeredDateIso || new Date().toISOString()).slice(0, 10);
      ensureRow(iso, s.registeredDate || iso);
      byDate[iso].totalUsers += 1;
      const st = (s.state || '').toLowerCase();
      if (st.includes('tamil')) byDate[iso].tamilNaduUsers += 1;
      else if (st.includes('kerala')) byDate[iso].keralaUsers += 1;
      else if (st.includes('karnataka')) byDate[iso].karnatakaUsers += 1;
      else if (st.includes('andhra')) byDate[iso].andhraUsers += 1;
      else if (st.includes('telangana')) byDate[iso].telanganaUsers += 1;
    });

    (savedSpends || []).forEach((sp) => {
      ensureRow(sp.dateIso);
      byDate[sp.dateIso].amountSpent = sp.amountSpentInr;
    });

    // Always ensure Today exists cleanly
    const todayIso = new Date().toISOString().slice(0, 10);
    ensureRow(todayIso);

    setAdData(Object.values(byDate).sort((a, b) => b.dateIso.localeCompare(a.dateIso)));
  };

  useEffect(() => {
    loadData();
  }, []);

  const persistRowSpend = async (dateIso: string, amount: number) => {
    const cleanAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
    setSavingDate(dateIso);
    const saved = await upsertAdSpend({ dateIso, amountSpent: cleanAmount });
    setSavingDate(null);
    if (saved) {
      setSaveNotice(`Saved ₹${cleanAmount.toLocaleString('en-IN')} ad spend for ${dateIso} in AWS RDS.`);
      setTimeout(() => setSaveNotice(''), 3000);
    }
  };

  const handleAmountSpentChange = (dateIso: string, newAmount: number) => {
    const cleanAmount = isNaN(newAmount) ? 0 : Math.max(0, Math.round(newAmount));
    setAdData((prev) =>
      prev.map((row) => (row.id === dateIso ? { ...row, amountSpent: cleanAmount } : row))
    );
  };

  const handleQuickAddSpend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryDate) return;
    const cleanAmount = Math.max(0, Math.round(parseFloat(entryAmount) || 0));
    setSavingDate(entryDate);
    const saved = await upsertAdSpend({ dateIso: entryDate, amountSpent: cleanAmount });
    setSavingDate(null);
    if (saved) {
      setAdData((prev) => {
        const exists = prev.some((r) => r.dateIso === entryDate);
        if (exists) {
          return prev.map((r) => (r.dateIso === entryDate ? { ...r, amountSpent: cleanAmount } : r));
        }
        const dt = new Date(`${entryDate}T00:00:00`);
        const next: DailyAdRecord = {
          id: entryDate,
          monthKey: entryDate.slice(0, 7),
          dateStr: dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          dateIso: entryDate,
          totalUsers: 0,
          amountSpent: cleanAmount,
          tamilNaduUsers: 0,
          keralaUsers: 0,
          karnatakaUsers: 0,
          andhraUsers: 0,
          telanganaUsers: 0,
        };
        return [next, ...prev].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
      });
      setEntryAmount('');
      setSaveNotice(`Stored ₹${cleanAmount.toLocaleString('en-IN')} ad spend for ${entryDate} permanently.`);
      setTimeout(() => setSaveNotice(''), 3500);
    }
  };

  const availableMonths = useMemo(() => {
    const keys = new Set(adData.map((r) => r.monthKey));
    keys.add(new Date().toISOString().slice(0, 7));
    const list = Array.from(keys)
      .sort((a, b) => b.localeCompare(a))
      .map((k) => {
        const [y, m] = k.split('-');
        const dt = new Date(Number(y), Number(m) - 1, 1);
        return {
          key: k,
          label: dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        };
      });
    return [{ key: 'all', label: 'All Months' }, ...list];
  }, [adData]);

  const filteredData = useMemo(() => {
    return adData.filter((row) => {
      if (selectedMonth !== 'all' && row.monthKey !== selectedMonth) return false;
      if (fromDate && row.dateIso < fromDate) return false;
      if (toDate && row.dateIso > toDate) return false;
      return true;
    });
  }, [adData, selectedMonth, fromDate, toDate]);

  const totalSpend = filteredData.reduce((acc, row) => acc + row.amountSpent, 0);
  const totalUsersAcquired = filteredData.reduce((acc, row) => acc + row.totalUsers, 0);
  const blendedCPR = totalUsersAcquired > 0 ? (totalSpend / totalUsersAcquired).toFixed(1) : '0';

  const todayIso = new Date().toISOString().slice(0, 10);
  const yesterdayDt = new Date();
  yesterdayDt.setDate(yesterdayDt.getDate() - 1);
  const yesterdayIso = yesterdayDt.toISOString().slice(0, 10);

  const todayRow = adData.find((r) => r.dateIso === todayIso) || {
    amountSpent: 0,
    totalUsers: metrics?.newToday || 0,
  };
  const spendToday = todayRow.amountSpent;
  const signupsToday = todayRow.totalUsers;
  const dailySignupsToAdSpendRatio = spendToday > 0 ? (signupsToday / (spendToday / 1000)).toFixed(1) : '0.0';
  const costPerSignupToAdSpend =
    spendToday > 0 && signupsToday > 0 ? (((spendToday / signupsToday) / spendToday) * 100).toFixed(2) : '0.00';

  const revenueNum = metrics?.totalRevenueINR || 0;
  const amountSpentByUsers = `₹${revenueNum.toLocaleString('en-IN')}`;
  const computedRoas = totalSpend > 0 ? `${(revenueNum / totalSpend).toFixed(2)}x ROAS` : 'No Spend Logged';

  const activeMonthLabel =
    availableMonths.find((m) => m.key === selectedMonth)?.label || 'Selected Period';

  const handleExportCSV = () => {
    const headers = [
      'Date,Total Users,Amount Spent (INR),CPR,Tamil Nadu,Kerala,Karnataka,Andhra,Telangana',
    ];
    const rows = filteredData.map((r) => {
      const cpr = r.totalUsers > 0 ? (r.amountSpent / r.totalUsers).toFixed(1) : '0';
      return `"${r.dateStr}",${r.totalUsers},${r.amountSpent},${cpr},${r.tamilNaduUsers},${r.keralaUsers},${r.karnatakaUsers},${r.andhraUsers},${r.telanganaUsers}`;
    });
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shilpi-spend-on-ads-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-black/[0.16]">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">Spend on Ads</h1>
          <p className="text-xs text-[#71717a] mt-0.5">
            Persistent daily ad spend tracking stored in AWS RDS, acquisition CPR, and state-level signups.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#121214] bg-white border border-black/[0.18] rounded-xl hover:border-[#e8276b]/40 hover:bg-[#faf8f9] transition-all self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5 text-[#e8276b]" />
          <span>Export {activeMonthLabel} CSV</span>
        </button>
      </div>

      {saveNotice && (
        <div className="p-3 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* 5 Summary KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider truncate">
              Spend on Ads ({activeMonthLabel.split(' ')[0]})
            </span>
            <DollarSign className="w-4 h-4 text-[#e8276b] shrink-0" />
          </div>
          <div className="text-2xl font-black text-[#121214] tabular-nums">
            ₹{totalSpend.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 pt-2 border-t border-black/[0.16] text-[11px] text-[#71717a] flex justify-between">
            <span>{filteredData.length} dates</span>
            <span className="font-bold text-[#e8276b]">Persisted</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider truncate">
              Signups / Ad Spend
            </span>
            <TrendingUp className="w-4 h-4 text-[#e8276b] shrink-0" />
          </div>
          <div className="text-2xl font-black text-[#e8276b] tabular-nums">
            {dailySignupsToAdSpendRatio} <span className="text-xs font-bold text-[#71717a]">/ ₹1k</span>
          </div>
          <div className="mt-2 pt-2 border-t border-black/[0.16] text-[11px] text-[#71717a] truncate">
            {signupsToday} today · ₹{spendToday.toLocaleString('en-IN')} spend
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider truncate">
              Spend Today
            </span>
            <Calendar className="w-4 h-4 text-[#121214] shrink-0" />
          </div>
          <div className="text-2xl font-black text-[#121214] tabular-nums">
            ₹{spendToday.toLocaleString('en-IN')}
          </div>
          <div className="mt-2 pt-2 border-t border-black/[0.16] text-[11px] text-[#71717a]">
            {todayIso}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider truncate">
              CPS / Ad Spend
            </span>
            <Target className="w-4 h-4 text-[#121214] shrink-0" />
          </div>
          <div className="text-2xl font-black text-[#121214] tabular-nums">
            ₹{signupsToday > 0 ? (spendToday / signupsToday).toFixed(1) : '0'}{' '}
            <span className="text-xs font-normal text-[#71717a]">CPR</span>
          </div>
          <div className="mt-2 pt-2 border-t border-black/[0.16] text-[11px] text-[#71717a]">
            {costPerSignupToAdSpend}% daily share
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#71717a] uppercase tracking-wider truncate">
              Spent by Users
            </span>
            <IndianRupee className="w-4 h-4 text-[#121214] shrink-0" />
          </div>
          <div className="text-2xl font-black text-[#121214] tabular-nums">{amountSpentByUsers}</div>
          <div className="mt-2 pt-2 border-t border-black/[0.16] text-[11px] flex justify-between">
            <span className="text-[#71717a]">Studio GMV</span>
            <span className="font-bold text-[#e8276b]">{computedRoas}</span>
          </div>
        </div>
      </div>

      {/* Quick Pick Any Date & Store Ad Spend Bar */}
      <form
        onSubmit={handleQuickAddSpend}
        className="bg-white rounded-2xl p-4 border border-black/[0.16] flex flex-col md:flex-row md:items-end justify-between gap-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
          <div>
            <label className="block text-[11px] font-bold text-[#71717a] uppercase tracking-wider mb-1">
              Select Date
            </label>
            <input
              type="date"
              required
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-bold bg-[#faf8f9] border border-black/[0.18] rounded-xl text-[#121214]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#71717a] uppercase tracking-wider mb-1">
              Amount Spent (₹)
            </label>
            <input
              type="number"
              min={0}
              required
              placeholder="e.g. 2500"
              value={entryAmount}
              onChange={(e) => setEntryAmount(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono font-bold bg-[#faf8f9] border border-black/[0.18] rounded-xl text-[#121214]"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={savingDate === entryDate}
          className="h-9 px-4 rounded-xl bg-[#e8276b] hover:bg-[#c71957] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{savingDate === entryDate ? 'Saving...' : 'Save Date Spend'}</span>
        </button>
      </form>

      {/* Main Ledger */}
      <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#faf8f9]/60">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#e8276b]" />
              <h3 className="text-sm sm:text-base font-black text-[#121214]">
                Daily Ad Spend Ledger ({activeMonthLabel})
              </h3>
            </div>
            <p className="text-xs text-[#71717a] mt-0.5">
              Edit any row below and press Enter or click Save to store permanently in PostgreSQL.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-black/[0.16]">
              <Filter className="w-3.5 h-3.5 text-[#e8276b]" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="text-xs font-bold text-[#121214] bg-transparent focus:outline-none cursor-pointer"
              >
                {availableMonths.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-black/[0.16]">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-[#71717a] uppercase">From</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  aria-label="From date"
                  className="text-xs font-bold text-[#121214] bg-transparent focus:outline-none cursor-pointer"
                />
              </div>
              <span className="text-black/25 text-xs">–</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold text-[#71717a] uppercase">To</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  aria-label="To date"
                  className="text-xs font-bold text-[#121214] bg-transparent focus:outline-none cursor-pointer"
                />
              </div>
            </div>

            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                className="px-2 py-1.5 text-xs font-bold text-[#e8276b] hover:underline"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[820px]">
            <thead className="bg-[#faf8f9] border-b border-black/[0.16] text-[#71717a] font-bold text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-5">Date</th>
                <th className="py-3.5 px-4 text-center">Total Users</th>
                <th className="py-3.5 px-5 w-64">Amount Spent (Stored)</th>
                <th className="py-3.5 px-4 text-center">CPR</th>
                <th className="py-3.5 px-3 text-center">Tamil Nadu</th>
                <th className="py-3.5 px-3 text-center">Kerala</th>
                <th className="py-3.5 px-3 text-center">Karnataka</th>
                <th className="py-3.5 px-3 text-center">Andhra</th>
                <th className="py-3.5 px-5 text-center">Telangana</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-xs text-[#71717a]">
                    No records in {activeMonthLabel}. Pick a date above to log ad spend.
                  </td>
                </tr>
              ) : (
                filteredData.map((row) => {
                  const cpr = row.totalUsers > 0 ? (row.amountSpent / row.totalUsers).toFixed(1) : '0';
                  const isToday = row.dateIso === todayIso;
                  const isYesterday = row.dateIso === yesterdayIso;
                  return (
                    <tr key={row.id} className="hover:bg-[#faf8f9]/70 transition-colors">
                      <td className="py-3.5 px-5 font-bold text-[#121214]">
                        <div className="flex items-center gap-2">
                          <span>{row.dateStr}</span>
                          {isToday && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#ffeef4] text-[#e8276b] font-bold">
                              Today
                            </span>
                          )}
                          {isYesterday && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/[0.05] text-[#121214] font-bold">
                              Yesterday
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="font-black text-sm text-[#121214] tabular-nums">
                          {row.totalUsers.toLocaleString('en-IN')}
                        </span>
                      </td>

                      <td className="py-3 px-5">
                        <div className="flex items-center gap-1.5">
                          <div className="relative flex-1 flex items-center">
                            <span className="absolute left-2.5 text-[#71717a] font-bold text-xs pointer-events-none">
                              ₹
                            </span>
                            <input
                              type="number"
                              min={0}
                              value={row.amountSpent}
                              onChange={(e) =>
                                handleAmountSpentChange(row.dateIso, parseFloat(e.target.value))
                              }
                              onBlur={() => persistRowSpend(row.dateIso, row.amountSpent)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  persistRowSpend(row.dateIso, row.amountSpent);
                                }
                              }}
                              className="w-full pl-6 pr-2.5 py-1.5 text-xs font-mono font-bold text-[#121214] bg-white border border-black/[0.12] rounded-xl focus:outline-none focus:border-[#e8276b]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => persistRowSpend(row.dateIso, row.amountSpent)}
                            disabled={savingDate === row.dateIso}
                            className="px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-[#121214] hover:bg-[#e8276b] text-white transition-colors shrink-0"
                          >
                            {savingDate === row.dateIso ? '...' : 'Save'}
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono font-bold text-[#121214] tabular-nums">
                        ₹{cpr}
                      </td>
                      <td className="py-3.5 px-3 text-center font-bold text-[#e8276b] tabular-nums">
                        {row.tamilNaduUsers}
                      </td>
                      <td className="py-3.5 px-3 text-center text-[#71717a] tabular-nums">
                        {row.keralaUsers}
                      </td>
                      <td className="py-3.5 px-3 text-center text-[#121214] font-semibold tabular-nums">
                        {row.karnatakaUsers}
                      </td>
                      <td className="py-3.5 px-3 text-center text-[#71717a] tabular-nums">
                        {row.andhraUsers}
                      </td>
                      <td className="py-3.5 px-5 text-center text-[#121214] font-semibold tabular-nums">
                        {row.telanganaUsers}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 bg-[#faf8f9] border-t border-black/[0.16] flex flex-col sm:flex-row sm:items-center justify-between text-xs text-[#71717a] gap-2">
          <div>
            Showing <strong className="text-[#121214]">{filteredData.length} dates</strong> · Acquired:{' '}
            <strong className="text-[#121214]">{totalUsersAcquired.toLocaleString('en-IN')} Studios</strong> · Budget Spent:{' '}
            <strong className="text-[#e8276b]">₹{totalSpend.toLocaleString('en-IN')}</strong>
          </div>
          <div>
            Blended CPR:{' '}
            <strong className="text-[#121214] font-bold">₹{blendedCPR} / studio</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
