import React, { useEffect, useMemo, useState } from 'react';
import {
  BackendEngagementOverview,
  EngagementAudienceSegment,
  cancelPushBroadcast,
  createPushBroadcast,
  deletePushBroadcast,
  fetchEngagementOverview,
  uploadEngagementImage,
} from '@/lib/api';
import {
  EngagementKpiCards,
  TargetAudienceFields,
  formatAudienceLabel,
  formatGeoLabel,
} from './EngagementShared';
import {
  Bell,
  CalendarClock,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

interface PushBroadcastViewProps {
  defaultFilter?: 'all' | 'scheduled';
}

function defaultScheduleDate(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return tomorrow.toISOString().slice(0, 10);
}

export const PushBroadcastView: React.FC<PushBroadcastViewProps> = ({ defaultFilter = 'all' }) => {
  const [overview, setOverview] = useState<BackendEngagementOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'scheduled' | 'sent'>(
    defaultFilter === 'scheduled' ? 'scheduled' : 'all'
  );

  // Form state
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetAudience, setTargetAudience] = useState<EngagementAudienceSegment>('all');
  const [targetBeauticianId, setTargetBeauticianId] = useState('');
  const [targetState, setTargetState] = useState('all');
  const [targetCity, setTargetCity] = useState('all');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState<'immediate' | 'scheduled'>(
    defaultFilter === 'scheduled' ? 'scheduled' : 'immediate'
  );
  const [scheduleDate, setScheduleDate] = useState(defaultScheduleDate);
  const [scheduleTime, setScheduleTime] = useState('10:00');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setHistoryFilter(defaultFilter === 'scheduled' ? 'scheduled' : 'all');
    if (defaultFilter === 'scheduled') {
      setDeliveryMode('scheduled');
    }
  }, [defaultFilter]);

  const loadOverview = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    const data = await fetchEngagementOverview();
    if (data) setOverview(data);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    void loadOverview(false);
  }, []);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    const res = await uploadEngagementImage(file);
    setUploading(false);
    e.target.value = '';
    if (res.success && res.url) {
      setImageUrl(res.url);
    } else {
      setFeedback({ kind: 'error', text: res.message || 'Image upload failed.' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!title.trim() || !message.trim()) {
      setFeedback({ kind: 'error', text: 'Campaign Title and Notification Message are required.' });
      return;
    }
    if (targetAudience === 'individual' && !targetBeauticianId) {
      setFeedback({ kind: 'error', text: 'Please select an individual user.' });
      return;
    }

    let scheduledIso: string | null = null;
    if (deliveryMode === 'scheduled') {
      const localDt = new Date(`${scheduleDate}T${scheduleTime}:00`);
      if (Number.isNaN(localDt.getTime())) {
        setFeedback({ kind: 'error', text: 'Please pick a valid schedule date and time.' });
        return;
      }
      scheduledIso = localDt.toISOString();
    }

    setSubmitting(true);
    const res = await createPushBroadcast({
      title: title.trim(),
      message: message.trim(),
      targetAudience,
      targetBeauticianId: targetAudience === 'individual' ? targetBeauticianId : null,
      targetState: targetState !== 'all' ? targetState : null,
      targetCity: targetCity !== 'all' ? targetCity : null,
      imageUrl,
      deliveryMode,
      scheduledAt: scheduledIso,
    });
    setSubmitting(false);

    if (!res.success) {
      setFeedback({ kind: 'error', text: res.message || 'Failed to save push broadcast.' });
      return;
    }

    setTitle('');
    setMessage('');
    setImageUrl(null);
    setShowCompose(false);
    setFeedback({
      kind: 'success',
      text:
        deliveryMode === 'scheduled'
          ? 'Broadcast scheduled cleanly. The server scheduler will deliver it automatically at the scheduled time.'
          : `Push broadcast sent to ${res.data?.recipientCount ?? 0} targeted merchant(s).`,
    });
    await loadOverview(true);
  };

  const handleCancelScheduled = async (id: string) => {
    const ok = await cancelPushBroadcast(id);
    if (ok) await loadOverview(true);
  };

  const handleDelete = async (id: string) => {
    const ok = await deletePushBroadcast(id);
    if (ok) await loadOverview(true);
  };

  const broadcasts = useMemo(() => {
    const list = overview?.broadcasts || [];
    if (historyFilter === 'scheduled') return list.filter((b) => b.status === 'scheduled');
    if (historyFilter === 'sent') return list.filter((b) => b.status === 'sent');
    return list;
  }, [overview?.broadcasts, historyFilter]);

  const states = overview?.filters?.states || [];
  const cities = overview?.filters?.cities || [];
  const merchants = overview?.filters?.merchants || [];

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Top Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-black/[0.16] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#e8276b]" />
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#71717a]">
              Push Engine · Immediate &amp; Scheduled
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#121214] tracking-[-0.03em]">
            {defaultFilter === 'scheduled' ? 'Scheduled Push Broadcasts' : 'Push Notifications'}
          </h1>
          <p className="text-xs sm:text-sm text-[#71717a] mt-1">
            Deliver instant push alerts to merchants&apos; Android &amp; iOS notification centers or schedule future drops.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => loadOverview(true)}
            disabled={refreshing}
            className="h-10 px-4 rounded-xl border border-black/[0.18] hover:border-[#e8276b]/40 bg-white text-xs font-semibold text-[#121214] flex items-center justify-center gap-2 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#71717a] ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setShowCompose((v) => !v);
            }}
            className="flex-1 sm:flex-initial h-10 px-4 rounded-xl bg-[#e8276b] hover:bg-[#c71957] text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showCompose ? 'Close Composer' : 'Compose Push Broadcast'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-semibold border ${
            feedback.kind === 'success'
              ? 'bg-[#ecfdf5] border-[#bbf7d0] text-[#15803d]'
              : 'bg-[#fef2f2] border-[#fecaca] text-[#dc2626]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 2. Compose Push Broadcast Form */}
      {showCompose && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl p-6 sm:p-8 border border-black/[0.16] shadow-sm space-y-6"
        >
          <div className="flex items-center justify-between border-b border-black/[0.08] pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#121214]">Compose Push Broadcast</h2>
              <p className="text-xs text-[#71717a]">
                Notifications appear immediately inside the app Notification Center and push via FCM/Expo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCompose(false)}
              className="p-2 rounded-xl hover:bg-[#f4f4f6] text-[#71717a]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                Campaign Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="e.g. Weekend Bridal Rush Alert"
                className="w-full h-10 px-3.5 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-medium text-[#121214] focus:outline-none focus:border-[#e8276b]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                Notification Message
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                placeholder="Write the message merchants will receive in their notification feed..."
                className="w-full p-3.5 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-medium text-[#121214] focus:outline-none focus:border-[#e8276b]"
              />
            </div>
          </div>

          <TargetAudienceFields
            targetAudience={targetAudience}
            onChangeAudience={setTargetAudience}
            targetState={targetState}
            onChangeState={setTargetState}
            targetCity={targetCity}
            onChangeCity={setTargetCity}
            targetBeauticianId={targetBeauticianId}
            onChangeBeauticianId={setTargetBeauticianId}
            states={states}
            cities={cities}
            merchants={merchants}
          />

          {/* Notification Image & Delivery Timing */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                Notification Image Uploader <span className="text-[#71717a] font-normal">(Optional)</span>
              </label>
              {imageUrl ? (
                <div className="relative h-28 rounded-2xl overflow-hidden border border-black/[0.16] bg-[#faf8f9]">
                  <img src={imageUrl} alt="Notification attachment" className="w-full h-full object-contain" />
                  <button
                    type="button"
                    onClick={() => setImageUrl(null)}
                    className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-bold"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2.5 h-24 rounded-2xl border-2 border-dashed border-black/[0.18] hover:border-[#e8276b] bg-[#faf8f9] cursor-pointer px-4">
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#e8276b]" />
                  ) : (
                    <Upload className="w-4 h-4 text-[#e8276b]" />
                  )}
                  <span className="text-xs font-semibold text-[#121214]">
                    {uploading ? 'Uploading image...' : 'Choose notification image'}
                  </span>
                  <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                </label>
              )}
            </div>

            <div className="space-y-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b]">
                Delivery Timing
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeliveryMode('immediate')}
                  className={`h-11 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    deliveryMode === 'immediate'
                      ? 'bg-[#121214] text-white border-[#121214]'
                      : 'bg-[#faf8f9] text-[#121214] border-black/[0.16]'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Immediately</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryMode('scheduled')}
                  className={`h-11 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    deliveryMode === 'scheduled'
                      ? 'bg-[#e8276b] text-white border-[#e8276b]'
                      : 'bg-[#faf8f9] text-[#121214] border-black/[0.16]'
                  }`}
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Schedule for Later</span>
                </button>
              </div>

              {deliveryMode === 'scheduled' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="date"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    required
                    className="h-10 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-semibold text-[#121214]"
                  />
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    required
                    className="h-10 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-semibold text-[#121214]"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-black/[0.08]">
            <button
              type="button"
              onClick={() => setShowCompose(false)}
              className="h-10 px-5 rounded-xl border border-black/[0.18] bg-white text-xs font-bold text-[#121214]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="h-10 px-6 rounded-xl bg-[#e8276b] hover:bg-[#c71957] text-white text-xs font-bold flex items-center gap-2 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{deliveryMode === 'scheduled' ? 'Schedule Broadcast' : 'Send Broadcast Now'}</span>
            </button>
          </div>
        </form>
      )}

      {/* 3. KPI Cards */}
      <EngagementKpiCards kpis={overview?.kpis} />

      {/* 4. Notification / Push Broadcast History */}
      <div className="bg-white rounded-3xl border border-black/[0.16] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#e8276b]" />
            <div>
              <h2 className="text-base font-extrabold text-[#121214]">Push Notification History</h2>
              <p className="text-xs text-[#71717a]">
                Immediate drops, scheduled queue, recipient counts, and cancellations.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {(['all', 'scheduled', 'sent'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setHistoryFilter(tab)}
                className={`h-8 px-3 rounded-xl text-xs font-bold capitalize transition-colors ${
                  historyFilter === tab
                    ? 'bg-[#121214] text-white'
                    : 'bg-[#faf8f9] text-[#52525b] border border-black/[0.1]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#71717a]">Loading push history...</div>
        ) : broadcasts.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#71717a]">
            No push notifications match this filter yet.
          </div>
        ) : (
          <div className="divide-y divide-black/[0.06]">
            {broadcasts.map((b) => {
              const badgeClass =
                b.status === 'sent'
                  ? 'bg-[#ecfdf5] text-[#15803d] border-[#bbf7d0]'
                  : b.status === 'scheduled'
                  ? 'bg-[#fef3c7] text-[#b45309] border-[#fde68a]'
                  : b.status === 'cancelled'
                  ? 'bg-[#f4f4f6] text-[#52525b] border-black/[0.12]'
                  : 'bg-[#fef2f2] text-[#dc2626] border-[#fecaca]';

              return (
                <div key={b.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    {b.imageUrl ? (
                      <img
                        src={b.imageUrl}
                        alt={b.title}
                        className="w-16 h-16 rounded-xl object-cover border border-black/[0.12] shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center shrink-0">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                    )}

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#121214]">{b.title}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${badgeClass}`}>
                          {b.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#52525b] line-clamp-2">{b.message}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#71717a] pt-0.5">
                        <span>
                          Audience: <strong className="text-[#121214]">{formatAudienceLabel(b.targetAudience)}</strong>
                        </span>
                        <span>
                          Geo: <strong className="text-[#121214]">{formatGeoLabel(b.targetState, b.targetCity)}</strong>
                        </span>
                        <span>
                          Recipients: <strong className="text-[#121214]">{b.recipientCount}</strong>
                        </span>
                        {b.scheduledAt && (
                          <span>
                            Scheduled: <strong className="text-[#121214]">{new Date(b.scheduledAt).toLocaleString()}</strong>
                          </span>
                        )}
                        {b.sentAt && (
                          <span>
                            Sent: <strong className="text-[#121214]">{new Date(b.sentAt).toLocaleString()}</strong>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {b.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => handleCancelScheduled(b.id)}
                        className="h-8 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-800"
                      >
                        Cancel Schedule
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(b.id)}
                      className="h-8 w-8 rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 flex items-center justify-center"
                      title="Delete Broadcast"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default PushBroadcastView;
