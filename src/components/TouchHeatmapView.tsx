import React, { useState, useEffect, useMemo } from 'react';
import {
  fetchTouchTelemetry,
  fetchShops,
  BackendTouchTelemetry,
  BackendShopRecord,
} from '@/lib/api';
import {
  Flame,
  Smartphone,
  Layers,
  Wifi,
  Battery,
  BatteryCharging,
  Download,
  CheckCircle2,
  MonitorSmartphone,
} from 'lucide-react';

export const TouchHeatmapView: React.FC = () => {
  const [selectedScreen, setSelectedScreen] = useState<'Billing' | 'Appointments' | 'Dashboard' | 'Catalog'>('Billing');
  const [exportNotice, setExportNotice] = useState<string>('');
  const [telemetry, setTelemetry] = useState<BackendTouchTelemetry | null>(null);
  const [shops, setShops] = useState<BackendShopRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchTouchTelemetry(), fetchShops()]).then(([tel, s]) => {
      setTelemetry(tel);
      setShops(s || []);
      setLoading(false);
    });
  }, []);

  const totalEvents = telemetry?.totalTelemetryEvents ?? 0;
  const uniqueDevices = telemetry?.uniqueDevices ?? 0;
  const appVersions = telemetry?.appVersions ?? [];
  const androidCount = telemetry?.platformCounts?.Android ?? 0;
  const iosCount = telemetry?.platformCounts?.iOS ?? 0;
  const platformTotal = androidCount + iosCount;
  const androidPct = platformTotal > 0 ? Math.round((androidCount / platformTotal) * 100) : 0;
  const iosPct = platformTotal > 0 ? 100 - androidPct : 0;

  const domainActivity = telemetry?.domainActivity || {
    bookings: 0,
    payments: 0,
    clients: 0,
    packages: 0,
    gallery: 0,
  };

  // Real screen interaction metrics derived from live AWS RDS telemetry events & database activity
  const screenHotspots = useMemo(() => {
    const logged = (telemetry?.screenStats || []).filter((s) =>
      s.screenName.toLowerCase().includes(selectedScreen.toLowerCase())
    );
    const totalLoggedScreen = logged.reduce((sum, s) => sum + s.count, 0);

    if (selectedScreen === 'Billing') {
      const denom = Math.max(1, domainActivity.bookings + domainActivity.payments);
      return [
        {
          label: '1. Bookings / Invoices Recorded (RDS)',
          count: domainActivity.bookings,
          pct: Math.round((domainActivity.bookings / denom) * 100),
          note: `${domainActivity.bookings} real bookings stored in AWS RDS`,
        },
        {
          label: '2. Payments Settled (UPI / Cash)',
          count: domainActivity.payments,
          pct: Math.round((domainActivity.payments / denom) * 100),
          note: `${domainActivity.payments} payment transactions recorded`,
        },
        {
          label: '3. Live Mobile Billing Telemetry Pings',
          count: totalLoggedScreen,
          pct: totalEvents > 0 ? Math.round((totalLoggedScreen / totalEvents) * 100) : 0,
          note: `${totalLoggedScreen} screen telemetry events captured`,
        },
      ];
    }
    if (selectedScreen === 'Appointments') {
      const completedCount = shops.reduce((acc, s) => acc + s.completedOrders, 0);
      const pendingCount = shops.reduce((acc, s) => acc + s.pendingOrders, 0);
      const denom = Math.max(1, completedCount + pendingCount);
      return [
        {
          label: '1. Completed Appointments',
          count: completedCount,
          pct: Math.round((completedCount / denom) * 100),
          note: `${completedCount} completed bookings across ${shops.length} studios`,
        },
        {
          label: '2. Pending / In-Progress Appointments',
          count: pendingCount,
          pct: Math.round((pendingCount / denom) * 100),
          note: `${pendingCount} upcoming or enquiry bookings`,
        },
        {
          label: '3. Live Appointments Telemetry Pings',
          count: totalLoggedScreen,
          pct: totalEvents > 0 ? Math.round((totalLoggedScreen / totalEvents) * 100) : 0,
          note: `${totalLoggedScreen} screen telemetry events captured`,
        },
      ];
    }
    if (selectedScreen === 'Catalog') {
      const denom = Math.max(1, domainActivity.packages + domainActivity.gallery);
      return [
        {
          label: '1. Configured Service Packages',
          count: domainActivity.packages,
          pct: Math.round((domainActivity.packages / denom) * 100),
          note: `${domainActivity.packages} service packages across studios`,
        },
        {
          label: '2. Portfolio Lookbook Uploads',
          count: domainActivity.gallery,
          pct: Math.round((domainActivity.gallery / denom) * 100),
          note: `${domainActivity.gallery} real lookbook entries in RDS`,
        },
        {
          label: '3. Live Catalog Telemetry Pings',
          count: totalLoggedScreen,
          pct: totalEvents > 0 ? Math.round((totalLoggedScreen / totalEvents) * 100) : 0,
          note: `${totalLoggedScreen} screen telemetry events captured`,
        },
      ];
    }
    const totalOrders = domainActivity.bookings;
    const totalClients = domainActivity.clients;
    const denom = Math.max(1, totalOrders + totalClients);
    return [
      {
        label: '1. CRM Client Records Created',
        count: totalClients,
        pct: Math.round((totalClients / denom) * 100),
        note: `${totalClients} clients synced across ${shops.length} registered studios`,
      },
      {
        label: '2. Dashboard Order Operations',
        count: totalOrders,
        pct: Math.round((totalOrders / denom) * 100),
        note: `${totalOrders} bookings managed across studios`,
      },
      {
        label: '3. Live Dashboard Telemetry Pings',
        count: totalLoggedScreen,
        pct: totalEvents > 0 ? Math.round((totalLoggedScreen / totalEvents) * 100) : 0,
        note: `${totalLoggedScreen} screen telemetry events captured`,
      },
    ];
  }, [selectedScreen, telemetry, domainActivity, shops, totalEvents]);

  const handleExportTelemetry = () => {
    const payload = telemetry || { totalTelemetryEvents: 0, recentEvents: [] };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Shilpi_Telemetry_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportNotice('Exported real telemetry dataset from AWS RDS.');
    setTimeout(() => setExportNotice(''), 3000);
  };

  const recentEvents = telemetry?.recentEvents || [];

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header */}
      <div className="bg-white rounded-2xl p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#e8276b]" />
            <h1 className="text-xl sm:text-2xl font-black text-[#121214] tracking-tight">
              Touch Heatmap
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-black/[0.04] text-[#121214] border border-black/[0.12] text-[10px] font-extrabold uppercase tracking-wider">
              Live Telemetry &amp; UX
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#71717a] mt-1">
            Real interaction telemetry, screen dwell distribution, and device runtime data from AWS RDS.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportTelemetry}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-[#ff4f76] via-[#e8276b] to-[#b80f4b] rounded-xl shadow-sm shadow-[#e8276b]/20 hover:opacity-95 transition-all self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5 text-white" />
          <span>Export Telemetry</span>
        </button>
      </div>

      {exportNotice && (
        <div className="p-2.5 rounded-xl bg-[#ffeef4] text-[#e8276b] text-xs font-bold border border-[#e8276b]/25 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#e8276b] shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* 2. Four Real KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#121214] uppercase tracking-wider">
              Telemetry Events
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <Flame className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">
            {loading ? '—' : totalEvents.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-[#71717a] mt-1">
            {totalEvents > 0 ? 'Real events in app_telemetry_events' : '0 client telemetry pings logged yet'}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Unique Devices
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <Smartphone className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#e8276b]">
            {loading ? '—' : uniqueDevices.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-[#71717a] mt-1">
            {telemetry?.registeredDeviceTokens ?? 0} FCM device tokens in DB
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#121214] uppercase tracking-wider">
              Active App Versions
            </span>
            <div className="w-7 h-7 rounded-xl bg-black/[0.04] text-[#121214] flex items-center justify-center">
              <Layers className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">
            {loading ? '—' : `${appVersions.length} Release${appVersions.length === 1 ? '' : 's'}`}
          </div>
          <div className="text-[11px] text-[#71717a] mt-1 truncate">
            {appVersions.length > 0
              ? appVersions.map((v) => `${v.version} (${v.count})`).join(', ')
              : 'No version telemetry logged yet'}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-[#e8276b] uppercase tracking-wider">
              Platforms Recorded
            </span>
            <div className="w-7 h-7 rounded-xl bg-[#ffeef4] text-[#e8276b] flex items-center justify-center">
              <MonitorSmartphone className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#121214]">
            {loading
              ? '—'
              : platformTotal > 0
              ? `${androidPct}% Android`
              : '0 Recorded'}
          </div>
          <div className="text-[11px] text-[#71717a] mt-1">
            {platformTotal > 0
              ? `${iosPct}% iOS (${iosCount} iOS · ${androidCount} Android)`
              : 'Waiting for first device token or telemetry ping'}
          </div>
        </div>
      </div>

      {/* 3. Live Screen Interaction Breakdown */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-black/[0.16] gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-black text-[#121214] flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#121214]" />
              <span>Real Screen &amp; Feature Distribution</span>
            </h2>
            <p className="text-xs text-[#71717a]">
              Aggregated strictly from AWS RDS operations and recorded telemetry events.
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-[#faf8f9] p-1 rounded-xl border border-black/[0.16] text-xs">
            {(['Billing', 'Appointments', 'Dashboard', 'Catalog'] as const).map((scr) => (
              <button
                key={scr}
                type="button"
                onClick={() => setSelectedScreen(scr)}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  selectedScreen === scr
                    ? 'bg-white text-[#121214] shadow-sm'
                    : 'text-[#71717a] hover:text-[#121214]'
                }`}
              >
                {scr}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {screenHotspots.map((spot) => (
            <div key={spot.label} className="bg-[#faf8f9] p-3.5 rounded-xl border border-black/[0.16]">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-bold text-[#121214]">{spot.label}</span>
                <span className="font-mono font-bold text-[#e8276b]">
                  {spot.count.toLocaleString('en-IN')} ({spot.pct}%)
                </span>
              </div>
              <div className="w-full bg-black/[0.08] rounded-full h-2 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#ff4f76] to-[#e8276b] h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, spot.pct)}%` }}
                />
              </div>
              <p className="text-[11px] text-[#71717a] mt-1">{spot.note}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Real Device Telemetry Events Table */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#e8276b]" />
            <h2 className="text-sm sm:text-base font-black text-[#121214]">
              Recorded Device Telemetry Ledger
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-black/[0.04] text-[#71717a] font-bold">
              {recentEvents.length} events
            </span>
          </div>
          <span className="text-xs text-[#71717a]">
            Real hardware &amp; screen events from /api/v1/telemetry/event
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#faf8f9] text-[#71717a] border-b border-black/[0.16]">
              <tr>
                <th className="px-4 py-3 font-bold">Device ID</th>
                <th className="px-4 py-3 font-bold">Shop</th>
                <th className="px-4 py-3 font-bold">Platform</th>
                <th className="px-4 py-3 font-bold">App Version</th>
                <th className="px-4 py-3 font-bold">Battery</th>
                <th className="px-4 py-3 font-bold">Screen &amp; Network</th>
                <th className="px-4 py-3 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {recentEvents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-xs text-[#71717a]">
                    {loading
                      ? 'Loading device telemetry from AWS RDS...'
                      : 'No mobile telemetry events recorded yet. Events appear here automatically as mobile sessions report screen pings.'}
                  </td>
                </tr>
              ) : (
                recentEvents.map((item) => (
                  <tr key={item.id} className="hover:bg-[#faf8f9]/80 transition-colors">
                    <td className="px-4 py-3.5">
                      <span className="font-mono font-bold text-[#121214] bg-[#faf8f9] px-2 py-1 rounded-md border border-black/[0.16]">
                        {item.deviceId}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-[#121214]">{item.shopName}</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          item.platform === 'Android'
                            ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                            : 'bg-black/[0.04] text-[#121214] border-black/[0.12]'
                        }`}
                      >
                        {item.platform}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#71717a]">{item.appVersion}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 font-bold text-[#121214]">
                        {item.isCharging ? (
                          <BatteryCharging className="w-3.5 h-3.5 text-[#e8276b]" />
                        ) : (
                          <Battery className="w-3.5 h-3.5 text-[#71717a]" />
                        )}
                        <span>{item.battery}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 font-medium text-[#121214]">
                        <Wifi className="w-3 h-3 text-[#e8276b]" />
                        <span>{item.network}</span>
                        {item.latencyMs > 0 && (
                          <span className="text-[#71717a] font-mono">({item.latencyMs}ms)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#71717a] font-mono mt-0.5">
                        {item.recordedAt} · {item.screenName}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-[#e8276b] text-right">
                      {item.actionName}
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

export default TouchHeatmapView;
