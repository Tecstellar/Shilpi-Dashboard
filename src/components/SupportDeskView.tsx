import React, { useEffect, useMemo, useState } from 'react';
import {
  BackendSupportTicket,
  fetchSupportTickets,
  replySupportTicket,
  updateSupportTicketStatus,
} from '@/lib/api';
import {
  CheckCircle2,
  Headphones,
  Loader2,
  MapPin,
  MessageSquareReply,
  Phone,
  RefreshCw,
  Search,
  Send,
} from 'lucide-react';

export const SupportDeskView: React.FC = () => {
  const [tickets, setTickets] = useState<BackendSupportTicket[]>([]);
  const [summary, setSummary] = useState({ total: 0, open: 0, replied: 0, resolved: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'replied' | 'resolved'>('all');
  const [search, setSearch] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingTicketId, setSendingTicketId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadTickets = async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    const data = await fetchSupportTickets();
    setTickets(data.tickets);
    setSummary(data.summary);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    void loadTickets(false);
  }, []);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.merchantName.toLowerCase().includes(q) ||
        t.studioName.toLowerCase().includes(q) ||
        t.phone.includes(q) ||
        t.issue.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, search]);

  const handleSendReply = async (ticket: BackendSupportTicket, markResolved = false) => {
    const draft = (replyDrafts[ticket.id] ?? ticket.adminReply ?? '').trim();
    if (!draft) return;

    setSendingTicketId(ticket.id);
    setNotice(null);
    const res = await replySupportTicket(ticket.id, draft, markResolved ? 'resolved' : 'replied');
    setSendingTicketId(null);

    if (res.success) {
      setNotice(`Reply delivered to ${ticket.studioName} — merchant will see a pop-up & notification.`);
      setReplyDrafts((prev) => ({ ...prev, [ticket.id]: '' }));
      await loadTickets(true);
    }
  };

  const handleMarkStatus = async (ticketId: string, status: 'open' | 'replied' | 'resolved') => {
    const ok = await updateSupportTicketStatus(ticketId, status);
    if (ok) await loadTickets(true);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-black/[0.16] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#e8276b]" />
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#71717a]">
              App Settings → Live Merchant Support
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#121214] tracking-[-0.03em]">
            Support Desk
          </h1>
          <p className="text-xs sm:text-sm text-[#71717a] mt-1">
            Queries submitted from Android &amp; iOS app settings appear here. Replies pop up when merchants open the app.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadTickets(true)}
          disabled={refreshing}
          className="h-10 px-4 rounded-xl border border-black/[0.18] hover:border-[#e8276b]/40 bg-white text-xs font-semibold text-[#121214] flex items-center gap-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#71717a] ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh Queries</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-2xl px-4 py-3 text-xs font-semibold border bg-[#ecfdf5] border-[#bbf7d0] text-[#15803d]">
          {notice}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Queries', value: summary.total, color: 'text-[#121214]' },
          { label: 'Open / Waiting', value: summary.open, color: 'text-[#e8276b]' },
          { label: 'Replied', value: summary.replied, color: 'text-[#2563eb]' },
          { label: 'Resolved', value: summary.resolved, color: 'text-[#16a34a]' },
        ].map((k) => (
          <div key={k.label} className="bg-white rounded-2xl p-5 border border-black/[0.14] shadow-sm">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a] block">
              {k.label}
            </span>
            <span className={`text-2xl font-extrabold tabular-nums mt-1.5 block ${k.color}`}>
              {k.value}
            </span>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#71717a] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by merchant name, studio, phone, or issue..."
            className="w-full bg-[#faf8f9] border border-black/[0.16] rounded-xl pl-9 pr-3.5 py-2 text-xs text-[#121214] focus:outline-none focus:border-[#e8276b]"
          />
        </div>

        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          {(['all', 'open', 'replied', 'resolved'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`h-9 px-3 rounded-xl text-xs font-bold capitalize transition-colors ${
                statusFilter === tab
                  ? 'bg-[#121214] text-white'
                  : 'bg-[#faf8f9] text-[#52525b] border border-black/[0.12]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Ticket Feed */}
      <div className="space-y-4">
        {loading ? (
          <div className="bg-white rounded-3xl p-8 border border-black/[0.14] text-center text-xs text-[#71717a]">
            Loading support desk queries...
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 border border-black/[0.14] text-center space-y-2">
            <Headphones className="w-7 h-7 text-[#e8276b] mx-auto" />
            <p className="text-sm font-bold text-[#121214]">No support tickets yet</p>
            <p className="text-xs text-[#71717a]">
              When a merchant submits an issue from Settings → Support Desk in the app, it appears here.
            </p>
          </div>
        ) : (
          filteredTickets.map((t) => {
            const draft = replyDrafts[t.id] ?? '';
            const badgeClass =
              t.status === 'open'
                ? 'bg-[#ffeef4] text-[#e8276b] border-[#fbcfe8]'
                : t.status === 'replied'
                ? 'bg-blue-50 text-blue-700 border-blue-200'
                : 'bg-[#ecfdf5] text-[#15803d] border-[#bbf7d0]';

            return (
              <div key={t.id} className="bg-white rounded-3xl p-6 border border-black/[0.16] shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#121214]">{t.merchantName}</span>
                      <span className="text-xs font-semibold text-[#52525b]">· {t.studioName}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${badgeClass}`}>
                        {t.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#71717a]">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {t.phone}
                      </span>
                      {(t.city || t.state) && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {[t.city, t.state].filter(Boolean).join(', ')}
                        </span>
                      )}
                      <span>Submitted: {new Date(t.createdAt).toLocaleString()}</span>
                    </div>
                  </div>

                  {t.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => handleMarkStatus(t.id, 'resolved')}
                      className="h-8 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-700 inline-flex items-center gap-1.5 shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Resolved</span>
                    </button>
                  )}
                </div>

                {/* Merchant Issue */}
                <div className="p-4 rounded-2xl bg-[#faf8f9] border border-black/[0.1]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717a] block mb-1">
                    Merchant Issue
                  </span>
                  <p className="text-xs sm:text-sm text-[#121214] leading-relaxed whitespace-pre-wrap">
                    {t.issue}
                  </p>
                </div>

                {/* Previous Reply */}
                {t.adminReply && (
                  <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-emerald-200 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      <span className="inline-flex items-center gap-1">
                        <MessageSquareReply className="w-3.5 h-3.5" /> Sent Reply ({t.repliedBy || 'Support Desk'})
                      </span>
                      <span>
                        {t.repliedAt ? new Date(t.repliedAt).toLocaleString() : ''}{' '}
                        {t.replyPopupAckedAt ? '· Pop-up Seen' : '· Pending Pop-up'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-emerald-950 whitespace-pre-wrap">{t.adminReply}</p>
                  </div>
                )}

                {/* Reply Input */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                    }
                    placeholder={
                      t.adminReply
                        ? 'Send an updated reply to trigger a new app pop-up...'
                        : 'Type your reply — merchant sees it as an app pop-up & notification...'
                    }
                    className="flex-1 h-10 px-3.5 rounded-xl border border-black/[0.16] bg-white text-xs text-[#121214] focus:outline-none focus:border-[#e8276b]"
                  />
                  <button
                    type="button"
                    disabled={sendingTicketId === t.id || !draft.trim()}
                    onClick={() => handleSendReply(t, false)}
                    className="h-10 px-4 rounded-xl bg-[#e8276b] hover:bg-[#c71957] text-white text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {sendingTicketId === t.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Send Reply</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default SupportDeskView;
