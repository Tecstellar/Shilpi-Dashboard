import React, { useMemo, useState } from 'react';
import {
  EngagementAudienceSegment,
  EngagementFilterMerchant,
  EngagementKpis,
} from '@/lib/api';
import { Bell, Layers, Smartphone, Users, Search } from 'lucide-react';

export const AUDIENCE_OPTIONS: Array<{ value: EngagementAudienceSegment; label: string }> = [
  { value: 'all', label: 'All Users' },
  { value: 'active_7d', label: 'Active Users (Last 7 Days)' },
  { value: 'no_orders', label: 'No Orders Yet' },
  { value: 'has_orders', label: 'Has Created Orders' },
  { value: 'active_today', label: 'Active Today' },
  { value: 'individual', label: 'Individual User' },
];

export function formatAudienceLabel(segment: string): string {
  return AUDIENCE_OPTIONS.find((o) => o.value === segment)?.label || segment;
}

export function formatPlacementLabel(placement: string): string {
  return placement === 'banner_25'
    ? 'Banner (25% of screen)'
    : 'Full Screen (75% of screen)';
}

export function formatGeoLabel(state?: string | null, city?: string | null): string {
  const s = state && state !== 'all' ? state : '';
  const c = city && city !== 'all' ? city : '';
  if (c && s) return `${c}, ${s}`;
  if (s) return s;
  if (c) return c;
  return 'All Locations';
}

export const EngagementKpiCards: React.FC<{ kpis?: EngagementKpis | null }> = ({ kpis }) => {
  const cards = [
    {
      label: 'Live In-App Pop-ups',
      value: kpis?.livePopups ?? 0,
      sub: `${kpis?.totalPopups ?? 0} total created`,
      icon: Layers,
      accent: 'text-[#e8276b]',
      bg: 'bg-[#ffeef4] text-[#e8276b]',
    },
    {
      label: 'Push Broadcast',
      value: kpis?.pushBroadcasts ?? 0,
      sub: `${kpis?.scheduledBroadcasts ?? 0} scheduled in queue`,
      icon: Bell,
      accent: 'text-[#121214]',
      bg: 'bg-[#f4f4f6] text-[#121214]',
    },
    {
      label: 'Registered Merchants',
      value: kpis?.registeredMerchants ?? 0,
      sub: 'Active studio accounts',
      icon: Users,
      accent: 'text-[#121214]',
      bg: 'bg-[#f4f4f6] text-[#121214]',
    },
    {
      label: 'FCM Active Devices',
      value: kpis?.fcmActiveDevices ?? 0,
      sub: 'Push-reachable Android & iOS',
      icon: Smartphone,
      accent: 'text-[#16a34a]',
      bg: 'bg-[#ecfdf5] text-[#16a34a]',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white rounded-2xl p-5 border border-black/[0.14] shadow-sm flex items-start justify-between gap-3"
          >
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a] block">
                {card.label}
              </span>
              <span className={`text-2xl font-extrabold tabular-nums mt-1.5 block ${card.accent}`}>
                {card.value.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] text-[#71717a] mt-1 block">{card.sub}</span>
            </div>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.bg}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface TargetAudienceFieldsProps {
  targetAudience: EngagementAudienceSegment;
  onChangeAudience: (val: EngagementAudienceSegment) => void;
  targetState: string;
  onChangeState: (val: string) => void;
  targetCity: string;
  onChangeCity: (val: string) => void;
  targetBeauticianId: string;
  onChangeBeauticianId: (val: string) => void;
  states: string[];
  cities: string[];
  merchants: EngagementFilterMerchant[];
}

export const TargetAudienceFields: React.FC<TargetAudienceFieldsProps> = ({
  targetAudience,
  onChangeAudience,
  targetState,
  onChangeState,
  targetCity,
  onChangeCity,
  targetBeauticianId,
  onChangeBeauticianId,
  states,
  cities,
  merchants,
}) => {
  const [merchantSearch, setMerchantSearch] = useState('');

  const filteredMerchants = useMemo(() => {
    const q = merchantSearch.trim().toLowerCase();
    if (!q) return merchants;
    return merchants.filter(
      (m) =>
        m.businessName.toLowerCase().includes(q) ||
        m.ownerName.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        m.city.toLowerCase().includes(q)
    );
  }, [merchants, merchantSearch]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
            Target Audience
          </label>
          <select
            value={targetAudience}
            onChange={(e) => onChangeAudience(e.target.value as EngagementAudienceSegment)}
            className="w-full h-10 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b]"
          >
            {AUDIENCE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
            State
          </label>
          <select
            value={targetState}
            onChange={(e) => onChangeState(e.target.value)}
            disabled={targetAudience === 'individual'}
            className="w-full h-10 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b] disabled:opacity-50"
          >
            <option value="all">All States</option>
            {states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b] mb-1.5">
            City
          </label>
          <select
            value={targetCity}
            onChange={(e) => onChangeCity(e.target.value)}
            disabled={targetAudience === 'individual'}
            className="w-full h-10 px-3 rounded-xl border border-black/[0.16] bg-[#faf8f9] text-xs font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b] disabled:opacity-50"
          >
            <option value="all">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {targetAudience === 'individual' && (
        <div className="p-4 rounded-2xl bg-[#faf8f9] border border-black/[0.14] space-y-2.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#52525b]">
            Select Individual Merchant / Studio
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#71717a] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={merchantSearch}
              onChange={(e) => setMerchantSearch(e.target.value)}
              placeholder="Search by studio name, owner name, phone, or city..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-black/[0.14] bg-white text-xs text-[#121214] focus:outline-none focus:border-[#e8276b]"
            />
          </div>
          <select
            value={targetBeauticianId}
            onChange={(e) => onChangeBeauticianId(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-black/[0.16] bg-white text-xs font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b]"
          >
            <option value="">-- Choose Merchant --</option>
            {filteredMerchants.map((m) => (
              <option key={m.id} value={m.id}>
                {m.businessName} ({m.ownerName}) · {m.phone} {m.city ? `· ${m.city}` : ''}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
};
