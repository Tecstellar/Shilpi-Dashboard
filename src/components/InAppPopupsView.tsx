import React, { useEffect, useState } from 'react';
import {
  BackendEngagementOverview,
  BackendInAppPopup,
  EngagementAudienceSegment,
  createInAppPopup,
  deleteInAppPopup,
  fetchEngagementOverview,
  toggleInAppPopup,
  uploadEngagementImage,
} from '@/lib/api';
import {
  EngagementKpiCards,
  TargetAudienceFields,
  formatAudienceLabel,
  formatGeoLabel,
  formatPlacementLabel,
} from './EngagementShared';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

const APP_ROUTE_OPTIONS = [
  { value: 'home', label: 'Home Page (home)' },
  { value: 'bookings', label: 'Bookings & Orders' },
  { value: 'clients', label: 'Clients Directory' },
  { value: 'payments', label: 'Payments Ledger' },
  { value: 'gallery', label: 'My Gallery' },
  { value: 'reports', label: 'Business Reports' },
  { value: 'subscription', label: 'Subscription / Shilpi Pro' },
  { value: 'settings', label: 'Settings' },
];

function todayDateInput(): string {
  const now = new Date();
  return now.toISOString().slice(0, 10);
}

function plusDaysDateInput(days: number): string {
  const dt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 10);
}

export const InAppPopupsView: React.FC = () => {
  const [overview, setOverview] = useState<BackendEngagementOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Composer Form State
  const [title, setTitle] = useState('');
  const [targetAudience, setTargetAudience] = useState<EngagementAudienceSegment>('all');
  const [targetBeauticianId, setTargetBeauticianId] = useState('');
  const [targetState, setTargetState] = useState('all');
  const [targetCity, setTargetCity] = useState('all');
  const [placement, setPlacement] = useState<'full_screen_75' | 'banner_25'>('full_screen_75');
  const [displayType, setDisplayType] = useState<'single_image' | 'carousel'>('single_image');
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [dismissible, setDismissible] = useState(true);
  const [startDate, setStartDate] = useState(todayDateInput);
  const [endDate, setEndDate] = useState(() => plusDaysDateInput(7));
  const [actionLabel, setActionLabel] = useState('Explore Now');
  const [appRoute, setAppRoute] = useState('home');
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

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

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    setFeedback(null);

    const files = Array.from(fileList);
    const maxAllowed = displayType === 'single_image' ? 1 : Math.min(files.length, 10 - uploadedImages.length);
    const nextUrls: string[] = [];

    for (let i = 0; i < maxAllowed; i++) {
      const res = await uploadEngagementImage(files[i]);
      if (res.success && res.url) {
        nextUrls.push(res.url);
      } else {
        setFeedback({ kind: 'error', text: res.message || 'Image upload failed.' });
      }
    }

    if (nextUrls.length > 0) {
      if (displayType === 'single_image') {
        setUploadedImages([nextUrls[0]]);
        setPreviewSlideIdx(0);
      } else {
        setUploadedImages((prev) => [...prev, ...nextUrls].slice(0, 10));
      }
    }

    setUploading(false);
    e.target.value = '';
  };

  const handleDisplayTypeChange = (next: 'single_image' | 'carousel') => {
    setDisplayType(next);
    if (next === 'single_image' && uploadedImages.length > 1) {
      setUploadedImages([uploadedImages[0]]);
      setPreviewSlideIdx(0);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (uploadedImages.length === 0) {
      setFeedback({ kind: 'error', text: 'Please choose and upload at least one image.' });
      return;
    }
    if (targetAudience === 'individual' && !targetBeauticianId) {
      setFeedback({ kind: 'error', text: 'Please choose an individual merchant account.' });
      return;
    }

    setPublishing(true);
    const result = await createInAppPopup({
      title: title.trim() || null,
      targetAudience,
      targetBeauticianId: targetAudience === 'individual' ? targetBeauticianId : null,
      targetState: targetState !== 'all' ? targetState : null,
      targetCity: targetCity !== 'all' ? targetCity : null,
      placement,
      displayType,
      images: displayType === 'single_image' ? uploadedImages.slice(0, 1) : uploadedImages,
      dismissible,
      startDate,
      endDate,
      actionLabel: actionLabel.trim() || null,
      appRoute: appRoute.trim() || 'home',
    });
    setPublishing(false);

    if (!result.success) {
      setFeedback({ kind: 'error', text: result.message || 'Failed to publish in-app pop-up.' });
      return;
    }

    setTitle('');
    setUploadedImages([]);
    setPreviewSlideIdx(0);
    setActionLabel('Explore Now');
    setAppRoute('home');
    setShowCreateForm(false);
    setFeedback({ kind: 'success', text: 'In-app pop-up published cleanly to Android & iOS apps.' });
    await loadOverview(true);
  };

  const handleToggleActive = async (popup: BackendInAppPopup) => {
    const ok = await toggleInAppPopup(popup.id, !popup.isActive);
    if (ok) {
      await loadOverview(true);
    }
  };

  const handleDelete = async (popupId: string) => {
    const ok = await deleteInAppPopup(popupId);
    if (ok) {
      await loadOverview(true);
    }
  };

  const popups = overview?.popups || [];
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
              Engagement Studio · Android &amp; iOS
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#121214] tracking-[-0.03em]">
            In-app pop-ups and announcements
          </h1>
          <p className="text-xs sm:text-sm text-[#71717a] mt-1">
            Publish targeted full-screen (75%) or banner (25%) promotions with single image or carousel slides.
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
              setShowCreateForm((v) => !v);
            }}
            className="flex-1 sm:flex-initial h-10 px-4 rounded-xl bg-[#e8276b] hover:bg-[#c71957] text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showCreateForm ? 'Close Form' : 'New In-Pop-Up'}</span>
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

      {/* 2. New In-App Pop-up Builder Form */}
      {showCreateForm && (
        <form
          onSubmit={handlePublish}
          className="bg-white rounded-3xl p-6 sm:p-8 border border-black/[0.16] shadow-sm space-y-6"
        >
          <div className="flex items-center justify-between border-b border-black/[0.08] pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#121214]">New In-Pop-Up Campaign</h2>
              <p className="text-xs text-[#71717a]">
                Configure targeting, placement, creative slider images, dates, and app route action.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="p-2 rounded-xl hover:bg-[#f4f4f6] text-[#71717a]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                Title <span className="text-[#71717a] font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Festive Pro Upgrade Offer"
                className="w-full h-10 px-3.5 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-medium text-[#121214] focus:outline-none focus:border-[#e8276b]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                Placement
              </label>
              <select
                value={placement}
                onChange={(e) => setPlacement(e.target.value as 'full_screen_75' | 'banner_25')}
                className="w-full h-10 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b]"
              >
                <option value="full_screen_75">Full screen (75% of screen area)</option>
                <option value="banner_25">Banner (25% of screen area)</option>
              </select>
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

          {/* Display Type & Image Uploader */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                  Display Type
                </label>
                <select
                  value={displayType}
                  onChange={(e) => handleDisplayTypeChange(e.target.value as 'single_image' | 'carousel')}
                  className="w-full h-10 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                >
                  <option value="single_image">Single image</option>
                  <option value="carousel">Carousel multi-image (Slider)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                  {displayType === 'carousel'
                    ? 'Upload Carousel Images (Up to 10 slides)'
                    : 'Upload Pop-up Image'}
                </label>
                <label className="flex items-center justify-center gap-2.5 h-24 rounded-2xl border-2 border-dashed border-black/[0.18] hover:border-[#e8276b] bg-[#faf8f9] cursor-pointer px-4 text-center transition-colors">
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#e8276b]" />
                      <span className="text-xs font-semibold text-[#121214]">Uploading image...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-[#e8276b]" />
                      <span className="text-xs font-semibold text-[#121214]">
                        Choose file{displayType === 'carousel' ? '(s)' : ''} (PNG / JPG / WebP)
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    multiple={displayType === 'carousel'}
                    onChange={handleFilesSelected}
                    className="hidden"
                    disabled={uploading}
                  />
                </label>
              </div>
            </div>

            {/* Live Slider / Image Preview */}
            <div className="bg-[#121214] rounded-2xl p-4 text-white border border-black/[0.2] space-y-3">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-white/60">
                <span>
                  App Preview · {placement === 'full_screen_75' ? '75% Full Screen' : '25% Banner'}
                </span>
                <span>{uploadedImages.length} image(s)</span>
              </div>

              {uploadedImages.length === 0 ? (
                <div className="h-36 rounded-xl bg-white/[0.05] border border-white/10 flex flex-col items-center justify-center text-white/50 text-xs gap-1.5">
                  <ImageIcon className="w-5 h-5" />
                  <span>Uploaded slide preview appears here</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="relative h-40 rounded-xl overflow-hidden bg-black/40 border border-white/10">
                    <img
                      src={uploadedImages[Math.min(previewSlideIdx, uploadedImages.length - 1)]}
                      alt="Pop-up preview"
                      className="w-full h-full object-contain"
                    />
                    {uploadedImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewSlideIdx((i) => (i - 1 + uploadedImages.length) % uploadedImages.length)
                          }
                          className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewSlideIdx((i) => (i + 1) % uploadedImages.length)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>

                  {uploadedImages.length > 1 && (
                    <div className="flex items-center justify-center gap-1.5">
                      {uploadedImages.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPreviewSlideIdx(idx)}
                          className={`h-1.5 rounded-full transition-all ${
                            idx === previewSlideIdx ? 'w-5 bg-[#e8276b]' : 'w-1.5 bg-white/30'
                          }`}
                        />
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {uploadedImages.map((imgUrl, idx) => (
                      <div key={imgUrl + idx} className="relative w-12 h-12 rounded-lg overflow-hidden border border-white/15">
                        <img src={imgUrl} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            setUploadedImages((prev) => prev.filter((__, j) => j !== idx));
                            setPreviewSlideIdx(0);
                          }}
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center text-[10px]"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Dates, Dismiss Checkbox & Action CTA */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                Action Button Label
              </label>
              <input
                type="text"
                value={actionLabel}
                onChange={(e) => setActionLabel(e.target.value)}
                placeholder="Explore Now"
                className="w-full h-10 px-3.5 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-medium text-[#121214] focus:outline-none focus:border-[#e8276b]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
                App Route Action
              </label>
              <select
                value={appRoute}
                onChange={(e) => setAppRoute(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b]"
              >
                {APP_ROUTE_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none bg-[#faf8f9] px-4 py-2.5 rounded-xl border border-black/[0.12]">
            <input
              type="checkbox"
              checked={dismissible}
              onChange={(e) => setDismissible(e.target.checked)}
              className="w-4 h-4 accent-[#e8276b] rounded"
            />
            <span className="text-xs font-semibold text-[#121214]">
              Users can skip or dismiss this pop-up (Active)
            </span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-black/[0.08]">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="h-10 px-5 rounded-xl border border-black/[0.18] bg-white text-xs font-bold text-[#121214]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={publishing || uploading}
              className="h-10 px-6 rounded-xl bg-[#e8276b] hover:bg-[#c71957] text-white text-xs font-bold flex items-center gap-2 disabled:opacity-60"
            >
              {publishing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Publish Pop-Up</span>
            </button>
          </div>
        </form>
      )}

      {/* 3. Below Container Actions + 4 KPI Cards */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#e8276b]" />
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#52525b]">
            Engagement Snapshot
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadOverview(true)}
            disabled={refreshing}
            className="h-9 px-3.5 rounded-xl border border-black/[0.16] bg-white text-xs font-semibold text-[#121214] flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#71717a] ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setShowCreateForm(true);
            }}
            className="h-9 px-3.5 rounded-xl bg-[#121214] hover:bg-[#27272a] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New In-Pop-Up</span>
          </button>
        </div>
      </div>

      <EngagementKpiCards kpis={overview?.kpis} />

      {/* 4. In-App Pop-Up History */}
      <div className="bg-white rounded-3xl border border-black/[0.16] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-black/[0.08] flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[#121214]">In-App Pop-Up History</h2>
            <p className="text-xs text-[#71717a]">
              All published announcements, sliders, targeting filters, and merchant dismiss counts.
            </p>
          </div>
          <span className="text-xs font-bold text-[#71717a] tabular-nums">{popups.length} records</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#71717a]">Loading pop-up history...</div>
        ) : popups.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#71717a]">
            No in-app pop-ups published yet. Click <strong>New In-Pop-Up</strong> to launch one.
          </div>
        ) : (
          <div className="divide-y divide-black/[0.06]">
            {popups.map((item) => {
              const now = Date.now();
              const isExpired = new Date(item.endDate).getTime() < now;
              const isScheduledFuture = new Date(item.startDate).getTime() > now;
              const statusLabel = !item.isActive
                ? 'Paused'
                : isExpired
                ? 'Ended'
                : isScheduledFuture
                ? 'Scheduled'
                : 'Live';
              const statusClass =
                statusLabel === 'Live'
                  ? 'bg-[#ecfdf5] text-[#15803d] border-[#bbf7d0]'
                  : statusLabel === 'Paused'
                  ? 'bg-[#fef3c7] text-[#b45309] border-[#fde68a]'
                  : 'bg-[#f4f4f6] text-[#52525b] border-black/[0.12]';

              return (
                <div key={item.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-20 h-16 rounded-xl bg-[#121214] overflow-hidden border border-black/[0.12] shrink-0 relative">
                      {item.images[0] ? (
                        <img
                          src={item.images[0]}
                          alt={item.title || 'Popup'}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/40">
                          <ImageIcon className="w-5 h-5" />
                        </div>
                      )}
                      {item.images.length > 1 && (
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-bold text-white">
                          +{item.images.length - 1}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#121214] truncate">
                          {item.title || 'Untitled Image Pop-Up'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusClass}`}>
                          {statusLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#ffeef4] text-[#e8276b]">
                          {formatPlacementLabel(item.placement)}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#f4f4f6] text-[#121214]">
                          {item.displayType === 'carousel'
                            ? `Carousel (${item.images.length})`
                            : 'Single Image'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#71717a]">
                        <span>
                          Audience: <strong className="text-[#121214]">{formatAudienceLabel(item.targetAudience)}</strong>
                        </span>
                        <span>
                          Geo: <strong className="text-[#121214]">{formatGeoLabel(item.targetState, item.targetCity)}</strong>
                        </span>
                        <span>
                          Route: <strong className="text-[#121214]">{item.appRoute}</strong>
                        </span>
                        <span>
                          Dismissible: <strong className="text-[#121214]">{item.dismissible ? 'Yes' : 'Locked'}</strong>
                        </span>
                        <span>
                          Window:{' '}
                          <strong className="text-[#121214]">
                            {new Date(item.startDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} –{' '}
                            {new Date(item.endDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </strong>
                        </span>
                        <span>
                          Interactions: <strong className="text-[#121214]">{item.dismissCount ?? 0}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(item)}
                      className="h-8 px-3 rounded-xl border border-black/[0.16] bg-white hover:bg-[#faf8f9] text-xs font-semibold text-[#121214]"
                    >
                      {item.isActive ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="h-8 w-8 rounded-xl border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 flex items-center justify-center"
                      title="Delete Pop-up"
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

export default InAppPopupsView;
