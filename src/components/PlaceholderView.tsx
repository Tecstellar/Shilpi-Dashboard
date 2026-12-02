import React from 'react';
import {
  AdminSectionId,
  ADMIN_NAV_GROUPS,
} from './AdminSidebar';
import {
  Sparkles,
  BarChart2,
  Calendar,
  Filter,
  Download,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';

interface PlaceholderViewProps {
  sectionId: AdminSectionId;
}

export const PlaceholderView: React.FC<PlaceholderViewProps> = ({ sectionId }) => {
  // Find current item meta
  let currentItem: any = null;
  for (const g of ADMIN_NAV_GROUPS) {
    const found = g.items.find((item) => item.id === sectionId);
    if (found) {
      currentItem = found;
      break;
    }
  }

  if (sectionId === 'privacy-policy') {
    currentItem = {
      label: 'Privacy Policy & Data Protection',
      badge: 'Legal',
    };
  }

  const title = currentItem?.label || 'Console Module';

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-black/[0.16] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[#e8276b]" />
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#71717a]">
              Admin Operations Module
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#121214] tracking-[-0.03em]">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-[#71717a] mt-1">
            Enterprise telemetries and management interface for {title.toLowerCase()}.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            className="flex-1 sm:flex-initial h-10 px-4 rounded-xl border border-black/[0.18] hover:border-[#e8276b]/40 bg-white text-xs font-semibold text-[#121214] flex items-center justify-center gap-2 transition-all"
          >
            <Download className="w-3.5 h-3.5 text-[#71717a]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            className="flex-1 sm:flex-initial h-10 px-4 rounded-xl bg-[#e8276b] hover:bg-[#c71957] text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Action</span>
          </button>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#71717a] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={`Filter ${title.toLowerCase()} records...`}
            className="w-full bg-[#faf8f9] border border-black/[0.16] rounded-xl pl-9 pr-3.5 py-2 text-xs text-[#121214] focus:outline-none focus:border-[#e8276b]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button className="h-9 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-medium text-[#71717a] hover:text-[#121214] flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter</span>
          </button>
          <button className="h-9 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-medium text-[#71717a] hover:text-[#121214] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>Date Range</span>
          </button>
        </div>
      </div>

      {/* Module Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717a] block mb-1">
            Total Tracked Items
          </span>
          <span className="text-xl font-bold text-[#121214] tabular-nums">2,840</span>
          <p className="text-[11px] text-[#71717a] mt-1">Aggregated across all verified channels</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717a] block mb-1">
            Conversion / Accuracy
          </span>
          <span className="text-xl font-bold text-[#e8276b] tabular-nums">98.8%</span>
          <p className="text-[11px] text-[#71717a] mt-1">Health rating within optimal threshold</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717a] block mb-1">
            Last Synced
          </span>
          <span className="text-xl font-bold text-[#e8276b] tabular-nums">Just Now</span>
          <p className="text-[11px] text-[#71717a] mt-1">Direct stream from api.shilpiapp.tecstellar.com</p>
        </div>
      </div>

      {/* Main Content Placeholder Slate */}
      <div className="bg-white rounded-3xl p-10 border border-black/[0.16] shadow-sm text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center mx-auto">
          <Sparkles className="w-6 h-6" />
        </div>
        <div className="max-w-md mx-auto">
          <h3 className="text-base font-bold text-[#121214]">{title} Console Ready</h3>
          <p className="text-xs text-[#71717a] mt-1.5 leading-relaxed">
            This module is connected to the Shilpi Operations engine. We will wire live tabular controls and drill-down analytics for {title} according to your exact requirements.
          </p>
        </div>
      </div>
    </div>
  );
};

export default PlaceholderView;
