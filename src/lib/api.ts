/**
 * Shilpi Operations Console - Centralized Backend API Client
 * Connects directly to the live Shilpi PostgreSQL & Express Backend via authenticated /api/admin proxy
 */

const API_BASE_URL =
  process.env.NEXT_PUBLIC_DASHBOARD_PROXY_URL || '/api';

export interface BackendFounderMetrics {
  totalSalons: number;
  newToday: number;
  activeSalons: number;
  inactiveSalons: number;
  freePlanUsers: number;
  subscribers: number;
  revenueOnSubscription: number;
  totalRevenueINR: number;
  cashTotalINR: number;
  upiTotalINR: number;
  totalOrders: number;
  completedOrders: number;
  totalClients: number;
  totalIncompleteSignups: number;
  apiCallsToday: number;
  timestamp: string;
}

export interface BackendShopRecord {
  id: string;
  name: string;
  shop: string;
  businessName?: string;
  ownerName?: string;
  phone: string;
  location: string;
  city: string;
  state: string;
  pincode?: string;
  registeredDate: string;
  registeredDateIso: string;
  lastActiveIso?: string;
  daysActive: number;
  platform: 'Android' | 'iOS';
  platformRecorded?: boolean;
  activityToday: 'Active' | 'Inactive';
  plan: 'Pre-plan' | 'Pro Plan';
  subscriptionTier?: string;
  planExpiry: string;
  paymentStatus: 'Paid' | 'Trial Active';
  response: 'Positive';
  salesQuotaCompleted: number;
  totalRevenue: string;
  totalRevenueINR?: number;
  totalRevenueNumeric: number;
  totalCustomers: number;
  totalClients?: number;
  totalOrders: number;
  totalBookings?: number;
  totalPackages?: number;
  totalGallery?: number;
  totalExpenses?: number;
  completedOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
}

export interface BackendShopDetails {
  packages: Array<{
    id: string;
    name: string;
    serviceType: string;
    durationMinutes: number;
    priceINR: number;
    isActive: boolean;
  }>;
  bookings: Array<{
    id: string;
    clientName: string;
    clientPhone: string;
    status: string;
    serviceTitles: string;
    paymentMode: string;
    totalAmountINR: number;
    advanceINR: number;
    balanceDueINR: number;
    bookingDate: string;
    createdAt: string;
  }>;
  clients: Array<{
    id: string;
    name: string;
    phone: string;
    isVip: boolean;
    weddingDate: string | null;
    createdAt: string;
  }>;
}

export interface BackendBookingRecord {
  id: string;
  shopName: string;
  shopCity: string;
  beauticianName?: string;
  clientName: string;
  clientPhone: string;
  status: string;
  totalAmountINR: number;
  advanceINR: number;
  balanceDueINR: number;
  paymentMode: string;
  servicesUsed: number;
  bookingDate: string;
  createdAt: string;
  payments: Array<{
    id: string;
    amountINR: number;
    paymentMode: string;
    status: string;
    transactionRef: string | null;
    createdAt: string;
  }>;
}

export interface BackendIncompleteSignup {
  id: string;
  phone: string;
  status: 'Pending OTP' | 'Expired' | 'Wrong OTP' | 'Blocked';
  isVerified: boolean;
  otpSentCount: number;
  lastOtpSentAt: string;
  expiredAttempts: number;
  daysAgo: number;
  registeredAttemptAt: string;
  session: {
    sessionId: string;
    ipAddress: string;
    device: string;
    os: string;
    city: string;
    carrier: string;
  };
}

export interface BackendDeletedUser {
  id: string;
  shopName: string;
  ownerName: string;
  phone: string;
  city: string;
  state: string;
  signedUpDate: string;
  deletedDate: string;
  isPremium: boolean;
  planName: 'Pro Plan' | 'Free Plan';
  deletedBy: 'Self (App Settings)' | 'Admin (Super Admin)' | 'Admin (Ops Policy)';
  daysAgo: number;
  reason: string;
}

export interface BackendActivityLog {
  id: string;
  operationType: 'Invoice' | 'Order Book' | 'Registration' | 'Subscription' | 'Deletion' | string;
  associatedEntity: string;
  entityId: string;
  city: string;
  description: string;
  state: 'Paid' | 'Completed' | 'Pending' | 'Failed' | string;
  timestamp: string;
  displayTimestamp?: string;
  dateIso: string;
  amount?: string;
  action?: string;
  entityType?: string;
  details?: string;
}

export interface BackendTouchTelemetry {
  totalTelemetryEvents: number;
  uniqueDevices: number;
  registeredDeviceTokens: number;
  appVersions: Array<{ version: string; count: number }>;
  platformCounts: Record<string, number>;
  screenStats: Array<{ screenName: string; count: number; avgLatencyMs: number }>;
  domainActivity: {
    bookings: number;
    payments: number;
    clients: number;
    packages: number;
    gallery: number;
  };
  recentEvents: Array<{
    id: string;
    deviceId: string;
    shopName: string;
    platform: string;
    appVersion: string;
    battery: string;
    batteryLevel: number;
    isCharging: boolean;
    network: string;
    latencyMs: number;
    recordedAt: string;
    screenName: string;
    actionName: string;
  }>;
}

export interface BackendAppBug {
  id: string;
  beauticianId: string | null;
  shopName: string;
  ownerPhone: string;
  platform: string;
  appVersion: string;
  screenName: string;
  severity: 'low' | 'medium' | 'high' | 'critical' | string;
  errorMessage: string;
  stackTrace: string | null;
  status: 'Open' | 'Investigating' | 'Resolved' | string;
  reportedAt: string;
  createdAt: string;
}

const CLIENT_CACHE_TTL_MS = 120_000;
const STORAGE_CACHE_PREFIX = 'shilpi_cache_v1:';
const clientCache = new Map<string, { data: any; expiresAt: number }>();
const inFlight = new Map<string, Promise<any>>();

function readStorageCache<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.expiresAt > Date.now() && parsed.data !== undefined) {
      clientCache.set(key, { data: parsed.data, expiresAt: parsed.expiresAt });
      return parsed.data as T;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeStorageCache(key: string, data: any, expiresAt: number): void {
  if (typeof window === 'undefined' || data === null || data === undefined) return;
  try {
    window.localStorage.setItem(
      STORAGE_CACHE_PREFIX + key,
      JSON.stringify({ data, expiresAt })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getCachedSnapshot<T>(key: string): T | null {
  const cached = clientCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as T;
  }
  return readStorageCache<T>(key);
}

function setCachedSnapshot(key: string, data: any): void {
  if (data === null || data === undefined) return;
  const expiresAt = Date.now() + CLIENT_CACHE_TTL_MS;
  clientCache.set(key, { data, expiresAt });
  writeStorageCache(key, data, expiresAt);
}

async function fetchWithFastCache<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const mem = clientCache.get(key);
  if (mem && mem.expiresAt > Date.now()) {
    return mem.data as T;
  }

  const existing = inFlight.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = fetcher()
    .then((result) => {
      if (result !== null) {
        setCachedSnapshot(key, result);
      }
      inFlight.delete(key);
      return result;
    })
    .catch((err) => {
      inFlight.delete(key);
      throw err;
    });

  inFlight.set(key, promise);
  return promise;
}

export async function fetchFounderMetrics(): Promise<BackendFounderMetrics | null> {
  return fetchWithFastCache('founder-metrics', async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/founder-metrics`, { cache: 'no-store' });
      if (!res.ok) return null;
      const json = await res.json();
      return json.data;
    } catch {
      return null;
    }
  });
}

export async function fetchShops(): Promise<BackendShopRecord[]> {
  return fetchWithFastCache('shops', async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/shops`, { cache: 'no-store' });
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  });
}

export async function fetchShopDetails(shopId: string): Promise<BackendShopDetails | null> {
  return fetchWithFastCache(`shop-details:${shopId}`, async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/shops/${encodeURIComponent(shopId)}/details`, {
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json.data || null;
    } catch {
      return null;
    }
  });
}

export async function fetchBookings(): Promise<BackendBookingRecord[]> {
  return fetchWithFastCache('bookings', async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/bookings`, { cache: 'no-store' });
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  });
}

export async function fetchIncompleteSignups(): Promise<BackendIncompleteSignup[]> {
  return fetchWithFastCache('incomplete-signups', async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/incomplete-signups`, { cache: 'no-store' });
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  });
}

export async function deleteIncompleteSignup(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/incomplete-signups/${id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      clientCache.delete('incomplete-signups');
      clientCache.delete('founder-metrics');
    }
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchDeletedUsers(): Promise<BackendDeletedUser[]> {
  return fetchWithFastCache('deleted-users', async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/deleted-users`, { cache: 'no-store' });
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  });
}

export async function fetchActivityLogs(): Promise<BackendActivityLog[]> {
  return fetchWithFastCache('activity-logs', async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/activity-logs`, { cache: 'no-store' });
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  });
}

export async function fetchTouchTelemetry(): Promise<BackendTouchTelemetry | null> {
  return fetchWithFastCache('telemetry', async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/telemetry`, { cache: 'no-store' });
      if (!res.ok) return null;
      const json = await res.json();
      return json.data || null;
    } catch {
      return null;
    }
  });
}

export async function fetchAppBugs(): Promise<BackendAppBug[]> {
  return fetchWithFastCache('app-bugs', async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/app-bugs`, { cache: 'no-store' });
      if (!res.ok) return [];
      const json = await res.json();
      return json.data || [];
    } catch {
      return [];
    }
  });
}

export async function updateAppBugStatus(
  id: string,
  status: 'Open' | 'Investigating' | 'Resolved'
): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/app-bugs/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      clientCache.delete('app-bugs');
    }
    return res.ok;
  } catch {
    return false;
  }
}

export interface BackendConsoleUser {
  id: string;
  name: string;
  email: string;
  role: string;
  accessLevel: string;
  permissions: string[];
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface BackendAdSpendRow {
  dateIso: string;
  amountSpentInr: number;
  notes?: string | null;
  updatedBy?: string | null;
  updatedAt: string;
}

export interface BackendCallLog {
  id: string;
  beauticianId?: string | null;
  shopName: string;
  shopPhone: string;
  employeeEmail: string;
  employeeName: string;
  callStatus: 'Answered' | 'No Answer' | 'Not Reachable';
  responseType?: 'Positive' | 'Negative' | 'Neutral' | null;
  howHeard?: string | null;
  demoStatus?: string | null;
  serviceDoing?: string | null;
  feedback?: string | null;
  notes?: string | null;
  durationSeconds: number;
  responseDate: string;
  followUpDate?: string | null;
  createdAt: string;
}

export async function prefetchDashboardData(): Promise<void> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/bootstrap`, { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    const d = json?.data;
    if (!d) return;
    if (d.metrics) setCachedSnapshot('founder-metrics', d.metrics);
    if (Array.isArray(d.shops)) setCachedSnapshot('shops', d.shops);
    if (Array.isArray(d.bookings)) setCachedSnapshot('bookings', d.bookings);
    if (Array.isArray(d.activityLogs)) setCachedSnapshot('activity-logs', d.activityLogs);
    if (Array.isArray(d.deletedUsers)) setCachedSnapshot('deleted-users', d.deletedUsers);
  } catch {
    // Ignore transient bootstrap failures; individual views will still fetch on mount
  }
}

export async function updateShopAccount(
  shopId: string,
  payload: {
    businessName?: string;
    ownerName?: string;
    phone?: string;
    city?: string;
    plan?: 'Free Plan' | 'Pro Plan';
  }
): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/shops/${encodeURIComponent(shopId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      clientCache.delete('shops');
      clientCache.delete('founder-metrics');
      clientCache.delete('activity-logs');
    }
    return { success: res.ok, message: json.message };
  } catch {
    return { success: false, message: 'Network error while updating studio account.' };
  }
}

export async function deleteShopAccount(
  shopId: string
): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/shops/${encodeURIComponent(shopId)}`, {
      method: 'DELETE',
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      clientCache.delete('shops');
      clientCache.delete('founder-metrics');
      clientCache.delete('deleted-users');
      clientCache.delete('activity-logs');
    }
    return { success: res.ok, message: json.message };
  } catch {
    return { success: false, message: 'Network error while deleting studio account.' };
  }
}

export async function fetchConsoleUsers(): Promise<BackendConsoleUser[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/console-users`, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

export async function createConsoleUser(payload: {
  name: string;
  email: string;
  password: string;
  role: string;
  accessLevel: string;
  permissions: string[];
}): Promise<{ success: boolean; user?: BackendConsoleUser; message?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/console-users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    return { success: res.ok, user: json.data, message: json.message };
  } catch {
    return { success: false, message: 'Network error while creating user account.' };
  }
}

export async function resetConsoleUserPassword(payload: {
  email: string;
  currentPassword: string;
  newPassword: string;
}): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/console-users/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    return { success: res.ok, message: json.message };
  } catch {
    return { success: false, message: 'Network error while updating password.' };
  }
}

export async function fetchAdSpend(): Promise<BackendAdSpendRow[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/ad-spend`, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

export async function upsertAdSpend(payload: {
  dateIso: string;
  amountSpent: number;
  notes?: string;
}): Promise<BackendAdSpendRow | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/ad-spend`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data || null;
  } catch {
    return null;
  }
}

export async function fetchCallLogs(beauticianId?: string): Promise<BackendCallLog[]> {
  try {
    const q = beauticianId ? `?beauticianId=${encodeURIComponent(beauticianId)}` : '';
    const res = await fetch(`${API_BASE_URL}/admin/call-logs${q}`, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

export async function createCallLog(payload: {
  beauticianId?: string | null;
  shopName: string;
  shopPhone: string;
  callStatus: 'Answered' | 'No Answer' | 'Not Reachable';
  responseType?: 'Positive' | 'Negative' | 'Neutral' | null;
  howHeard?: string;
  demoStatus?: string;
  serviceDoing?: string;
  feedback?: string;
  notes?: string;
  durationSeconds: number;
  responseDate: string;
  followUpDate?: string;
}): Promise<{ success: boolean; data?: BackendCallLog; message?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/call-logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    return { success: res.ok, data: json.data, message: json.message };
  } catch {
    return { success: false, message: 'Failed to save call response.' };
  }
}

export async function upgradeShopSubscription(
  shopId: string,
  payload: {
    plan: string;
    duration: string;
    finalAmountINR: number;
    subStart: string;
    subEnd: string;
    adminNote?: string;
    paymentType?: string;
    paymentStatus?: string;
  }
): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/shops/${encodeURIComponent(shopId)}/subscription`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      clientCache.delete('shops');
      clientCache.delete('founder-metrics');
    }
    return res.ok;
  } catch {
    return false;
  }
}

// ─── Engagement (In-App Pop-ups, Push Broadcasts & Support Desk) ──────────────

export type EngagementAudienceSegment =
  | 'all'
  | 'active_7d'
  | 'no_orders'
  | 'has_orders'
  | 'active_today'
  | 'individual';

export interface EngagementKpis {
  livePopups: number;
  totalPopups: number;
  pushBroadcasts: number;
  scheduledBroadcasts: number;
  registeredMerchants: number;
  fcmActiveDevices: number;
}

export interface BackendInAppPopup {
  id: string;
  title?: string | null;
  targetAudience: EngagementAudienceSegment;
  targetBeauticianId?: string | null;
  targetState?: string | null;
  targetCity?: string | null;
  placement: 'full_screen_75' | 'banner_25';
  displayType: 'single_image' | 'carousel';
  images: string[];
  dismissible: boolean;
  startDate: string;
  endDate: string;
  actionLabel?: string | null;
  appRoute: string;
  isActive: boolean;
  dismissCount?: number;
  createdBy?: string | null;
  createdAt: string;
}

export interface BackendPushBroadcast {
  id: string;
  title: string;
  message: string;
  targetAudience: EngagementAudienceSegment;
  targetBeauticianId?: string | null;
  targetState?: string | null;
  targetCity?: string | null;
  imageUrl?: string | null;
  deliveryMode: 'immediate' | 'scheduled';
  scheduledAt?: string | null;
  status: 'scheduled' | 'processing' | 'sent' | 'cancelled' | 'failed';
  sentAt?: string | null;
  recipientCount: number;
  pushSentCount: number;
  errorMessage?: string | null;
  createdBy?: string | null;
  createdAt: string;
}

export interface EngagementFilterMerchant {
  id: string;
  businessName: string;
  ownerName: string;
  phone: string;
  city: string;
  state: string;
}

export interface BackendEngagementOverview {
  kpis: EngagementKpis;
  popups: BackendInAppPopup[];
  broadcasts: BackendPushBroadcast[];
  filters: {
    states: string[];
    cities: string[];
    merchants: EngagementFilterMerchant[];
  };
}

export interface BackendSupportTicket {
  id: string;
  beauticianId: string;
  merchantName: string;
  studioName: string;
  phone: string;
  city?: string | null;
  state?: string | null;
  subject: string;
  issue: string;
  status: 'open' | 'replied' | 'resolved';
  adminReply?: string | null;
  repliedBy?: string | null;
  repliedAt?: string | null;
  replyPopupAckedAt?: string | null;
  createdAt: string;
}

function compressFileForUpload(file: File): Promise<{ mimeType: string; dataBase64: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      const allowedMime =
        file.type === 'image/png' ||
        file.type === 'image/jpeg' ||
        file.type === 'image/webp' ||
        file.type === 'image/gif'
          ? file.type
          : 'image/jpeg';

      if (file.size <= 1_100_000) {
        const commaIdx = result.indexOf(',');
        resolve({
          mimeType: allowedMime,
          dataBase64: commaIdx !== -1 ? result.slice(commaIdx + 1) : result,
        });
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const commaIdx = result.indexOf(',');
          resolve({
            mimeType: allowedMime,
            dataBase64: commaIdx !== -1 ? result.slice(commaIdx + 1) : result,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.84);
        const commaIdx = compressed.indexOf(',');
        resolve({
          mimeType: 'image/jpeg',
          dataBase64: commaIdx !== -1 ? compressed.slice(commaIdx + 1) : compressed,
        });
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadEngagementImage(
  file: File
): Promise<{ success: boolean; url?: string; message?: string }> {
  try {
    const encoded = await compressFileForUpload(file);
    const res = await fetch(`${API_BASE_URL}/admin/engagement/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: file.name || 'image.jpg',
        mimeType: encoded.mimeType,
        dataBase64: encoded.dataBase64,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.data?.url) {
      return { success: false, message: json?.error?.message || json?.message || 'Upload failed' };
    }
    return { success: true, url: json.data.url };
  } catch (err: any) {
    return { success: false, message: err?.message || 'Image upload failed' };
  }
}

export async function fetchEngagementOverview(): Promise<BackendEngagementOverview | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/engagement/overview`, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.data || null;
  } catch {
    return null;
  }
}

export async function createInAppPopup(payload: {
  title?: string | null;
  targetAudience: EngagementAudienceSegment;
  targetBeauticianId?: string | null;
  targetState?: string | null;
  targetCity?: string | null;
  placement: 'full_screen_75' | 'banner_25';
  displayType: 'single_image' | 'carousel';
  images: string[];
  dismissible: boolean;
  startDate: string;
  endDate: string;
  actionLabel?: string | null;
  appRoute: string;
}): Promise<{ success: boolean; data?: BackendInAppPopup; message?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/engagement/popups`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    return {
      success: res.ok && Boolean(json?.success),
      data: json?.data,
      message: json?.error?.message || json?.message,
    };
  } catch {
    return { success: false, message: 'Failed to publish in-app pop-up.' };
  }
}

export async function toggleInAppPopup(id: string, isActive: boolean): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/engagement/popups/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteInAppPopup(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/engagement/popups/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function createPushBroadcast(payload: {
  title: string;
  message: string;
  targetAudience: EngagementAudienceSegment;
  targetBeauticianId?: string | null;
  targetState?: string | null;
  targetCity?: string | null;
  imageUrl?: string | null;
  deliveryMode: 'immediate' | 'scheduled';
  scheduledAt?: string | null;
}): Promise<{ success: boolean; data?: BackendPushBroadcast; message?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/engagement/broadcasts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    return {
      success: res.ok && Boolean(json?.success),
      data: json?.data,
      message: json?.error?.message || json?.message,
    };
  } catch {
    return { success: false, message: 'Failed to create push broadcast.' };
  }
}

export async function cancelPushBroadcast(id: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/admin/engagement/broadcasts/${encodeURIComponent(id)}/cancel`,
      { method: 'PATCH' }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deletePushBroadcast(id: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/admin/engagement/broadcasts/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchSupportTickets(): Promise<{
  summary: { total: number; open: number; replied: number; resolved: number };
  tickets: BackendSupportTicket[];
}> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/support/tickets`, { cache: 'no-store' });
    if (!res.ok) return { summary: { total: 0, open: 0, replied: 0, resolved: 0 }, tickets: [] };
    const json = await res.json();
    return (
      json?.data || {
        summary: { total: 0, open: 0, replied: 0, resolved: 0 },
        tickets: [],
      }
    );
  } catch {
    return { summary: { total: 0, open: 0, replied: 0, resolved: 0 }, tickets: [] };
  }
}

export async function replySupportTicket(
  id: string,
  adminReply: string,
  status: 'replied' | 'resolved' = 'replied'
): Promise<{ success: boolean; data?: BackendSupportTicket; message?: string }> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/support/tickets/${encodeURIComponent(id)}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adminReply, status }),
    });
    const json = await res.json();
    return {
      success: res.ok && Boolean(json?.success),
      data: json?.data,
      message: json?.error?.message || json?.message,
    };
  } catch {
    return { success: false, message: 'Failed to send reply.' };
  }
}

export async function updateSupportTicketStatus(
  id: string,
  status: 'open' | 'replied' | 'resolved'
): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/support/tickets/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
