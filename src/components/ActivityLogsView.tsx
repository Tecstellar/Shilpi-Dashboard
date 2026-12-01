import React, { useState, useMemo, useEffect } from 'react';
import { fetchActivityLogs, getCachedSnapshot, BackendActivityLog } from '@/lib/api';
import {
  FileText,
  Activity,
  CreditCard,
  Receipt,
  Calendar,
  Filter,
  Search,
  Download,
  Building2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  UserPlus,
  Trash2,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';

export type LogOperationType =
  | 'Invoice'
  | 'Order Book'
  | 'Registration'
  | 'Subscription'
  | 'Deletion';

export interface ActivityLogRecord {
  id: string;
  operationType: LogOperationType;
  associatedEntity: string;
  entityId: string;
  city: string;
  description: string;
  state: 'Paid' | 'Completed' | 'Pending' | 'Failed';
  timestamp: string;
  dateIso: string;
  amount?: string;
}

function mapBackendLogs(backendLogs: BackendActivityLog[]): ActivityLogRecord[] {
  return (backendLogs || []).map((l) => {
    const opRaw = (l.operationType || l.action || '').trim();
    const opLower = opRaw.toLowerCase();
    const opType: LogOperationType =
      opRaw === 'Invoice' || opLower.includes('invoice')
        ? 'Invoice'
        : opRaw === 'Order Book' || opLower.includes('order') || opLower.includes('booking')
        ? 'Order Book'
        : opRaw === 'Subscription' || opLower.includes('subscription')
        ? 'Subscription'
        : opRaw === 'Deletion' || opLower.includes('delet')
        ? 'Deletion'
        : 'Registration';

    const dateObj = new Date(l.timestamp || Date.now());
    const dateIso = l.dateIso || (l.timestamp ? l.timestamp.slice(0, 10) : new Date().toISOString().slice(0, 10));
    const isToday = dateIso === new Date().toISOString().slice(0, 10);

    return {
      id: l.id,
      operationType: opType,
      associatedEntity: l.associatedEntity || l.entityType || 'Shilpi Studio',
      entityId: l.entityId || 'SYS',
      city: l.city || '—',
      description: l.description || l.details || `${opType} logged in AWS RDS`,
      state: (l.state as ActivityLogRecord['state']) || 'Completed',
      timestamp:
        l.displayTimestamp ||
        (isToday
          ? `Today, ${dateObj.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
          : dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })),
      dateIso,
      amount: l.amount,
    };
  });
}

export const ActivityLogsView: React.FC = () => {
  const initialCached = getCachedSnapshot<BackendActivityLog[]>('activity-logs');
  const [logs, setLogs] = useState<ActivityLogRecord[]>(() =>
    initialCached ? mapBackendLogs(initialCached) : []
  );
  const [selectedOperation, setSelectedOperation] = useState<'All' | LogOperationType>('All');
  const [selectedCity, setSelectedCity] = useState<string>('All');
  const [selectedStudioTarget, setSelectedStudioTarget] = useState<string>('All');
  const [exactDate, setExactDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportNotice, setExportNotice] = useState<string>('');
  const [loading, setLoading] = useState(!initialCached);

  useEffect(() => {
    fetchActivityLogs().then((backendLogs) => {
      setLogs(mapBackendLogs(backendLogs || []));
      setLoading(false);
    });
  }, []);

  // Extract unique cities & beauty studios
  const cities = useMemo(() => Array.from(new Set(logs.map((l) => l.city))).sort(), [logs]);
  const studios = useMemo(() => Array.from(new Set(logs.map((l) => l.associatedEntity))).sort(), [logs]);

  // Filtered Activity Logs
  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      if (selectedOperation !== 'All' && item.operationType !== selectedOperation) return false;
      if (selectedCity !== 'All' && item.city !== selectedCity) return false;
      if (selectedStudioTarget !== 'All' && item.associatedEntity !== selectedStudioTarget) return false;
      if (exactDate && item.dateIso !== exactDate) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesEntity = item.associatedEntity.toLowerCase().includes(q);
        const matchesDesc = item.description.toLowerCase().includes(q);
        const matchesCity = item.city.toLowerCase().includes(q);
        const matchesType = item.operationType.toLowerCase().includes(q);
        if (!matchesEntity && !matchesDesc && !matchesCity && !matchesType) return false;
      }

      return true;
    });
  }, [logs, selectedOperation, selectedCity, selectedStudioTarget, exactDate, searchQuery]);

  // Aggregate KPI Cards: Activity Records, Active Scope, Payments, Invoices
  const kpis = useMemo(() => {
    const activityRecords = logs.length;
    const activeScope = new Set(logs.map((l) => l.associatedEntity)).size;
    const payments = logs.filter((l) => l.operationType === 'Subscription' || l.state === 'Paid').length;
    const invoices = logs.filter((l) => l.operationType === 'Invoice').length;

    return {
      activityRecords,
      activeScope,
      payments,
      invoices,
    };
  }, [logs]);

  const handleExportCSV = () => {
    setExportNotice('Exporting chronological Activity Audit Log to CSV...');
    setTimeout(() => {
      const headers = 'Operation Type,Associated Entity,Entity ID,City,Activity Description,State,Timestamp,Amount\n';
      const rows = filteredLogs
        .map(
          (l) =>
            `"${l.operationType}","${l.associatedEntity}","${l.entityId}","${l.city}","${l.description.replace(/"/g, '""')}","${l.state}","${l.timestamp}","${l.amount || ''}"`
        )
        .join('\n');
      const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Shilpi_Activity_Logs_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setExportNotice('Activity log export complete!');
      setTimeout(() => setExportNotice(''), 3000);
    }, 500);
  };

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* 1. Header & Filters */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#e8276b] animate-pulse" />
              <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
                Activity Logs
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25 text-[10px] font-extrabold uppercase tracking-wider">
                Immutable Ledger
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#71717a] mt-1">
              Chronological log of transactions, mutations, registrations, payments, and account deletions across Shilpi.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] via-[#e8276b] to-[#b80f4b] rounded-xl shadow-sm shadow-[#e8276b]/20 hover:opacity-95 transition-all self-start lg:self-auto"
          >
            <Download className="w-3.5 h-3.5 text-white" />
            <span>Export Activity Log</span>
          </button>
        </div>

        {/* Filter Controls: Operation Type, City, Single/All Beauty Studio Target, Exact Date */}
        <div className="pt-3 border-t border-black/[0.16] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {/* Operation Type Filter */}
            <div className="flex items-center gap-1.5 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16]">
              <Filter className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="font-medium text-[#71717a]">Operation:</span>
              <select
                aria-label="Filter by Operation Type"
                value={selectedOperation}
                onChange={(e) => setSelectedOperation(e.target.value as any)}
                className="bg-transparent font-bold text-[#121214] outline-none cursor-pointer"
              >
                <option value="All">All Operations</option>
                <option value="Invoice">Invoice</option>
                <option value="Order Book">Order Book</option>
                <option value="Registration">Registration</option>
                <option value="Subscription">Subscription</option>
                <option value="Deletion">Deletion</option>
              </select>
            </div>

            {/* City Filter */}
            <div className="flex items-center gap-1.5 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16]">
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

            {/* Target Beauty Studio (Single or All) */}
            <div className="flex items-center gap-1.5 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16]">
              <Building2 className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="font-medium text-[#71717a]">Target:</span>
              <select
                aria-label="Target Beauty Studio"
                value={selectedStudioTarget}
                onChange={(e) => setSelectedStudioTarget(e.target.value)}
                className="bg-transparent font-bold text-[#121214] outline-none cursor-pointer max-w-[165px] truncate"
              >
                <option value="All">All Beauty Studios</option>
                {studios.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Exact Date Picker */}
            <div className="flex items-center gap-1.5 bg-[#faf8f9] px-3 py-1.5 rounded-xl border border-black/[0.16]">
              <Calendar className="w-3.5 h-3.5 text-[#e8276b]" />
              <span className="font-medium text-[#71717a]">Exact Date:</span>
              <input
                type="date"
                value={exactDate}
                onChange={(e) => setExactDate(e.target.value)}
                className="bg-transparent font-bold text-[#121214] outline-none cursor-pointer"
              />
              {exactDate && (
                <button
                  type="button"
                  onClick={() => setExactDate('')}
                  className="text-[10px] text-[#a50f45] font-bold hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-56">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#71717a]" />
            <input
              type="text"
              placeholder="Search entity, invoice, event..."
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

      {/* 2. Four KPI Cards: Activity Records, Active Scope, Payments, Invoices */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Activity Records */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Activity Records
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <Activity className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.activityRecords}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Logged mutations</div>
        </div>

        {/* Active Scope */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#121214] uppercase tracking-wider">
              Active Scope
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <Building2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">{kpis.activeScope} Beauty Studios</div>
          <div className="text-[11px] text-[#71717a] mt-1">Participating entities</div>
        </div>

        {/* Payments */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Payments
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <CreditCard className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.payments}</div>
          <div className="text-[11px] text-[#e8276b]/80 mt-1">Settled transactions</div>
        </div>

        {/* Invoices */}
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Invoices
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <Receipt className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">{kpis.invoices}</div>
          <div className="text-[11px] text-[#71717a] mt-1">Generated tax receipts</div>
        </div>
      </div>

      {/* 3. Table: Operation Type, Associated Entity, Activity Description, State, Timestamp */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Chronological Audit Trail
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {filteredLogs.length} events
            </span>
          </div>
          <span className="text-xs text-[#71717a]">
            System transaction records & state changes
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#71717a] border-b border-black/[0.16]">
              <tr>
                <th className="px-4 py-3 font-bold">Operation Type</th>
                <th className="px-4 py-3 font-bold">Associated Entity</th>
                <th className="px-4 py-3 font-bold min-w-[280px]">Activity Description</th>
                <th className="px-4 py-3 font-bold text-center">State</th>
                <th className="px-4 py-3 font-bold text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-xs text-[#71717a]">
                    No activity logs match the selected filter conditions.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                    {/* Operation Type */}
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          log.operationType === 'Invoice'
                            ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/30'
                            : log.operationType === 'Order Book'
                            ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                            : log.operationType === 'Subscription'
                            ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                            : log.operationType === 'Registration'
                            ? 'bg-black/[0.04] text-[#121214] border-black/[0.18]'
                            : 'bg-[#ffeef4] text-[#a50f45] border-[#e8276b]/30'
                        }`}
                      >
                        {log.operationType === 'Invoice' && <Receipt className="w-3 h-3" />}
                        {log.operationType === 'Order Book' && <ShoppingBag className="w-3 h-3" />}
                        {log.operationType === 'Subscription' && <CreditCard className="w-3 h-3" />}
                        {log.operationType === 'Registration' && <UserPlus className="w-3 h-3" />}
                        {log.operationType === 'Deletion' && <Trash2 className="w-3 h-3" />}
                        <span>{log.operationType}</span>
                      </span>
                    </td>

                    {/* Associated Entity */}
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[#121214]">{log.associatedEntity}</div>
                      <div className="text-[11px] text-[#71717a] font-mono">
                        {log.entityId} · {log.city}
                      </div>
                    </td>

                    {/* Activity Description */}
                    <td className="px-4 py-3.5">
                      <div className="text-[11px] text-[#121214] font-medium max-w-lg truncate">
                        {log.description}
                      </div>
                      {log.amount && (
                        <div className="text-[10px] font-mono font-bold text-[#e8276b]">
                          Amount: {log.amount}
                        </div>
                      )}
                    </td>

                    {/* State */}
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          log.state === 'Paid'
                            ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                            : log.state === 'Completed'
                            ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                            : log.state === 'Pending'
                            ? 'bg-black/[0.04] text-[#121214] border-black/[0.12]'
                            : 'bg-[#ffeef4] text-[#a50f45] border-[#e8276b]/30'
                        }`}
                      >
                        {log.state}
                      </span>
                    </td>

                    {/* Timestamp */}
                    <td className="px-4 py-3.5 text-right font-mono text-[11px] text-[#71717a]">
                      {log.timestamp}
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

export default ActivityLogsView;
