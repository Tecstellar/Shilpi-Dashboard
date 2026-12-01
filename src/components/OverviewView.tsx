import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  Search,
  Filter,
  Phone,
  MapPin,
  Calendar,
  Smartphone,
  Activity,
  Sparkles,
  ArrowLeft,
  Store,
  FileText,
  IndianRupee,
  ShoppingBag,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  Download,
  Building2,
  Tag,
  CreditCard,
  Plus,
  MessageSquare,
  HelpCircle,
  PhoneCall,
  PhoneOff,
  PhoneMissed,
  Layers,
  Scissors,
  Package,
  CalendarPlus,
  Edit3,
  RefreshCw,
  X,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';
import {
  fetchShops,
  fetchShopDetails,
  fetchCallLogs,
  createCallLog,
  upgradeShopSubscription,
  getCachedSnapshot,
  BackendShopRecord,
  BackendShopDetails,
  BackendCallLog,
} from '@/lib/api';

export type MerchantFilterPill =
  | 'All'
  | 'Registered'
  | 'Positive Response'
  | 'Negative Response'
  | 'Follow-ups'
  | 'Active'
  | 'Inactive'
  | 'Free Plan Limit'
  | 'Pro Plan'
  | 'Shop vs Bills'
  | 'Shop vs Customers'
  | 'Beauticians vs Bills';

export interface MerchantRecord {
  id: string;
  name: string;
  shop: string;
  phone: string;
  secondaryPhone?: string;
  address: string;
  location: string;
  state: string;
  pincode: string;
  registeredDate: string;
  daysActive: number;
  launchedActiveDate: string;
  platform: 'Android' | 'iOS';
  activityToday: 'Active' | 'Inactive';
  plan: 'Free Plan' | 'Pre-plan' | 'Pro Plan';
  planExpiry: string;
  paymentStatus: 'Paid' | 'Pending' | 'Trial Active';
  response: 'Positive' | 'Negative' | 'Follow-up';
  salesQuotaCompleted: number; // out of 100
  totalRevenue: string;
  totalCustomers: number;
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  totalBills: number;
  isIndependentBeautician: boolean;
  businessCategory: string;
  gstin: string;
  appVersion: string;
}

export interface PastCallResponse {
  id: string;
  callStatus: 'Answered' | 'No Answer' | 'Not Reachable';
  responseType?: 'Positive' | 'Negative';
  howHeard?: string;
  demoStatus?: 'WhatsApp Demo' | 'Call Demo' | 'No Demo';
  serviceDoing?: string;
  notes: string;
  feedback?: string;
  responseDate: string;
  reportedBy: string;
  employeeEmail?: string;
  durationSeconds?: number;
  scheduleFollowUp: string;
}

export interface OverviewViewProps {
  currentUser?: {
    email: string;
    name?: string;
    role?: string;
  };
  initialShopId?: string | null;
  onClearInitialShop?: () => void;
}

function formatTalkTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function OverviewView({
  currentUser,
  initialShopId,
  onClearInitialShop,
}: OverviewViewProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const nextYearObj = new Date();
  nextYearObj.setFullYear(nextYearObj.getFullYear() + 1);
  const nextYearIso = nextYearObj.toISOString().slice(0, 10);

  const signedInActorLabel = currentUser?.name
    ? `${currentUser.name} (${currentUser.email})`
    : currentUser?.email || 'Console Admin';

  const [activePill, setActivePill] = useState<MerchantFilterPill>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMerchant, setSelectedMerchant] = useState<MerchantRecord | null>(null);

  // --- SHOP DETAIL STATE ---
  // Manual Plan Upgrade State (Hidden / Collapsed by default)
  const [isUpgradeExpanded, setIsUpgradeExpanded] = useState(false);
  const [upgradingPlan, setUpgradingPlan] = useState(false);
  const [upgradePlan, setUpgradePlan] = useState('Pro Plan');
  const [upgradeDuration, setUpgradeDuration] = useState('1 Year (Annual)');
  const [baseAmount, setBaseAmount] = useState<number>(9999);
  const [discountType, setDiscountType] = useState<'Percentage' | 'Fixed'>('Percentage');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [adminNote, setAdminNote] = useState('');
  const [paymentType, setPaymentType] = useState('UPI');
  const [paymentStatus, setPaymentStatus] = useState('Completed');
  const [subStart, setSubStart] = useState(todayIso);
  const [subEnd, setSubEnd] = useState(nextYearIso);
  const [isEditingSub, setIsEditingSub] = useState(false);
  const [upgradeSuccessMsg, setUpgradeSuccessMsg] = useState('');

  // Call Responses & Admin Notes State
  const [showAddResponse, setShowAddResponse] = useState(false);
  const [callStatus, setCallStatus] = useState<'Answered' | 'No Answer' | 'Not Reachable'>('Answered');
  const [responseNature, setResponseNature] = useState<'Positive' | 'Negative'>('Positive');
  const [howHeard, setHowHeard] = useState('Instagram Reels Bridal Ad');
  const [demoStatus, setDemoStatus] = useState<'WhatsApp Demo' | 'Call Demo' | 'No Demo'>('WhatsApp Demo');
  const [serviceDoing, setServiceDoing] = useState('');
  const [callNote, setCallNote] = useState('');
  const [customerFeedback, setCustomerFeedback] = useState('');
  const [responseDate, setResponseDate] = useState(todayIso);
  const [scheduleFollowUp, setScheduleFollowUp] = useState('');

  // Live Call Timer (auto-starts when Add Response is open with Answered)
  const [callDurationSeconds, setCallDurationSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [savingCallLog, setSavingCallLog] = useState(false);
  const [callLogFeedbackMsg, setCallLogFeedbackMsg] = useState('');

  // Past Call Responses from AWS RDS
  const [pastResponses, setPastResponses] = useState<PastCallResponse[]>([]);

  // Catalogs & History Collapsed Accordion States (Always collapsed by default)
  const [isCatalogExpanded, setIsCatalogExpanded] = useState(false);
  const [isOrdersExpanded, setIsOrdersExpanded] = useState(false);
  const [isAppointmentsExpanded, setIsAppointmentsExpanded] = useState(false);

  // Calculate discount and final amount
  const discountAmount =
    discountType === 'Percentage'
      ? Math.round((baseAmount * discountValue) / 100)
      : discountValue;
  const finalAmount = Math.max(0, baseAmount - discountAmount);

  // 1. Merchant Filter Pills Requested by User
  const filterPills: MerchantFilterPill[] = [
    'All',
    'Registered',
    'Positive Response',
    'Negative Response',
    'Follow-ups',
    'Active',
    'Inactive',
    'Free Plan Limit',
    'Pro Plan',
    'Shop vs Bills',
    'Shop vs Customers',
    'Beauticians vs Bills',
  ];

  const mapBackendShopsToMerchants = (realShops: BackendShopRecord[]): MerchantRecord[] =>
    (realShops || []).map((s) => ({
      id: s.id,
      name: s.name,
      shop: s.shop,
      phone: s.phone,
      address: s.location || '—',
      location: s.city || '—',
      state: s.state || '—',
      pincode: '—',
      registeredDate: s.registeredDate,
      daysActive: s.daysActive,
      launchedActiveDate: s.registeredDate,
      platform: s.platform || 'Android',
      activityToday: s.activityToday,
      plan: s.plan,
      planExpiry: s.planExpiry,
      paymentStatus: s.paymentStatus,
      response: s.response || 'Positive',
      salesQuotaCompleted: s.salesQuotaCompleted || 0,
      totalRevenue: s.totalRevenue || '₹0',
      totalCustomers: s.totalCustomers || 0,
      totalOrders: s.totalOrders || 0,
      completedOrders: s.completedOrders || 0,
      pendingOrders: s.pendingOrders || 0,
      cancelledOrders: s.cancelledOrders || 0,
      totalBills: s.totalOrders || 0,
      isIndependentBeautician: s.shop.toLowerCase().includes('makeover') || s.shop.toLowerCase().includes('artistry'),
      businessCategory: 'Bridal Makeover Studio',
      gstin: '—',
      appVersion: 'Shilpi Mobile v1.0',
    }));

  // Merchants state initialized synchronously from warm cache/localStorage when available
  const initialShopsCache = getCachedSnapshot<BackendShopRecord[]>('shops');
  const [merchants, setMerchants] = useState<MerchantRecord[]>(() =>
    initialShopsCache ? mapBackendShopsToMerchants(initialShopsCache) : []
  );
  const [loadingShops, setLoadingShops] = useState(!initialShopsCache);
  const [selectedShopDetails, setSelectedShopDetails] = useState<BackendShopDetails | null>(null);
  const [loadingShopDetails, setLoadingShopDetails] = useState(false);

  useEffect(() => {
    if (!initialShopId || merchants.length === 0) return;
    const match = merchants.find((m) => m.id === initialShopId);
    if (match) {
      setSelectedMerchant(match);
      onClearInitialShop?.();
    }
  }, [initialShopId, merchants, onClearInitialShop]);

  useEffect(() => {
    if (!selectedMerchant) {
      setSelectedShopDetails(null);
      setPastResponses([]);
      setShowAddResponse(false);
      setIsUpgradeExpanded(false);
      setIsCatalogExpanded(false);
      setIsOrdersExpanded(false);
      setIsAppointmentsExpanded(false);
      setIsTimerRunning(false);
      return;
    }
    setLoadingShopDetails(true);
    Promise.all([
      fetchShopDetails(selectedMerchant.id),
      fetchCallLogs(selectedMerchant.id),
    ]).then(([details, logs]) => {
      setSelectedShopDetails(details);
      setPastResponses(
        (logs || []).map((l: BackendCallLog) => ({
          id: l.id,
          callStatus: l.callStatus,
          responseType: l.responseType === 'Positive' || l.responseType === 'Negative' ? l.responseType : undefined,
          howHeard: l.howHeard || undefined,
          demoStatus: (l.demoStatus as PastCallResponse['demoStatus']) || undefined,
          serviceDoing: l.serviceDoing || undefined,
          notes: l.notes || '',
          feedback: l.feedback || undefined,
          responseDate: l.responseDate,
          reportedBy: l.employeeName ? `${l.employeeName} (${l.employeeEmail})` : l.employeeEmail,
          employeeEmail: l.employeeEmail,
          durationSeconds: l.durationSeconds,
          scheduleFollowUp: l.followUpDate || '',
        }))
      );
      setLoadingShopDetails(false);
    });
  }, [selectedMerchant]);

  // Automatic Call Talk Timer when Add Response is open and Call Status === 'Answered'
  useEffect(() => {
    if (!showAddResponse || callStatus !== 'Answered' || !isTimerRunning) {
      return;
    }
    const id = window.setInterval(() => {
      setCallDurationSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [showAddResponse, callStatus, isTimerRunning]);

  // Escape key closes merchant pop-up modal
  useEffect(() => {
    if (!selectedMerchant) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedMerchant(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedMerchant]);

  useEffect(() => {
    fetchShops().then((realShops) => {
      if (realShops && realShops.length > 0) {
        setMerchants(mapBackendShopsToMerchants(realShops));
      } else {
        setMerchants([]);
      }
      setLoadingShops(false);
    });
  }, []);

  // Filter Merchants List
  const filteredMerchants = useMemo(() => {
    return merchants.filter((m) => {
      const matchSearch =
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.shop.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.phone.includes(searchQuery) ||
        m.location.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchSearch) return false;

      switch (activePill) {
        case 'Registered':
          return true;
        case 'Positive Response':
          return m.response === 'Positive';
        case 'Negative Response':
          return m.response === 'Negative';
        case 'Follow-ups':
          return m.response === 'Follow-up';
        case 'Active':
          return m.activityToday === 'Active';
        case 'Inactive':
          return m.activityToday === 'Inactive';
        case 'Free Plan Limit':
          return m.plan !== 'Pro Plan';
        case 'Pro Plan':
          return m.plan === 'Pro Plan';
        case 'Shop vs Bills':
          return !m.isIndependentBeautician && m.totalBills > 0;
        case 'Shop vs Customers':
          return !m.isIndependentBeautician && m.totalCustomers > 0;
        case 'Beauticians vs Bills':
          return m.isIndependentBeautician;
        default:
          return true;
      }
    });
  }, [merchants, activePill, searchQuery]);

  const handleToggleAddResponse = () => {
    const nextOpen = !showAddResponse;
    setShowAddResponse(nextOpen);
    setCallLogFeedbackMsg('');
    if (nextOpen) {
      setCallDurationSeconds(0);
      setIsTimerRunning(callStatus === 'Answered');
    } else {
      setIsTimerRunning(false);
    }
  };

  const handleSaveResponse = async () => {
    if (!selectedMerchant) return;
    setSavingCallLog(true);
    setCallLogFeedbackMsg('');
    const spokenDuration = callStatus === 'Answered' ? callDurationSeconds : 0;

    const result = await createCallLog({
      beauticianId: selectedMerchant.id,
      shopName: selectedMerchant.shop,
      shopPhone: selectedMerchant.phone,
      callStatus,
      responseType: callStatus === 'Answered' ? responseNature : null,
      howHeard: callStatus === 'Answered' ? howHeard : undefined,
      demoStatus: callStatus === 'Answered' ? demoStatus : undefined,
      serviceDoing: callStatus === 'Answered' ? serviceDoing : undefined,
      feedback: callStatus === 'Answered' ? customerFeedback : undefined,
      notes: callNote,
      durationSeconds: spokenDuration,
      responseDate,
      followUpDate: scheduleFollowUp || undefined,
    });

    if (result.success && result.data) {
      const saved = result.data;
      const newEntry: PastCallResponse = {
        id: saved.id,
        callStatus: saved.callStatus,
        responseType: saved.responseType === 'Positive' || saved.responseType === 'Negative' ? saved.responseType : undefined,
        howHeard: saved.howHeard || undefined,
        demoStatus: (saved.demoStatus as PastCallResponse['demoStatus']) || undefined,
        serviceDoing: saved.serviceDoing || undefined,
        notes: saved.notes || '',
        feedback: saved.feedback || undefined,
        responseDate: saved.responseDate,
        reportedBy: saved.employeeName ? `${saved.employeeName} (${saved.employeeEmail})` : saved.employeeEmail,
        employeeEmail: saved.employeeEmail,
        durationSeconds: saved.durationSeconds,
        scheduleFollowUp: saved.followUpDate || '',
      };
      setPastResponses((prev) => [newEntry, ...prev]);
      setShowAddResponse(false);
      setIsTimerRunning(false);
      setCallDurationSeconds(0);
      setCallNote('');
      setCustomerFeedback('');
      setCallLogFeedbackMsg('Saved to AWS RDS');
    } else {
      setCallLogFeedbackMsg(result.message || 'Could not save call log.');
    }
    setSavingCallLog(false);
  };

  const handleUpgradePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMerchant) return;
    setUpgradingPlan(true);
    const ok = await upgradeShopSubscription(selectedMerchant.id, {
      plan: upgradePlan,
      duration: upgradeDuration,
      finalAmountINR: finalAmount,
      subStart,
      subEnd,
      adminNote,
      paymentType,
      paymentStatus,
    });
    setUpgradingPlan(false);

    if (ok) {
      const updatedPlanLabel: MerchantRecord['plan'] =
        upgradePlan.toLowerCase().includes('free') ? 'Free Plan' : 'Pro Plan';
      setSelectedMerchant((prev) =>
        prev ? { ...prev, plan: updatedPlanLabel, planExpiry: subEnd, paymentStatus: 'Paid' } : null
      );
      setMerchants((prev) =>
        prev.map((m) =>
          m.id === selectedMerchant.id
            ? { ...m, plan: updatedPlanLabel, planExpiry: subEnd, paymentStatus: 'Paid' }
            : m
        )
      );
      setUpgradeSuccessMsg(`Upgraded ${selectedMerchant.shop} to ${upgradePlan}. Valid until ${subEnd}.`);
      setTimeout(() => setUpgradeSuccessMsg(''), 5000);
    } else {
      setUpgradeSuccessMsg('Failed to update plan in AWS RDS. Please retry.');
    }
  };

  // =========================================================================
  // 80% POP-UP CARD MODAL: SHOP OVERVIEW (WHEN TOUCHING SHOP NAME)
  // =========================================================================
  const merchantModal = selectedMerchant ? (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={() => setSelectedMerchant(null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${selectedMerchant.shop} Overview`}
        onClick={(e) => e.stopPropagation()}
        className="w-[92vw] max-w-6xl h-[86vh] bg-[#faf8f9] rounded-2xl border border-black/[0.18] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Sticky Modal Top Bar */}
        <div className="bg-white px-5 py-3.5 border-b border-black/[0.16] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#e8276b] text-white flex items-center justify-center font-bold text-base shrink-0">
              {selectedMerchant.shop.charAt(0)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-[#121214] truncate">
                  {selectedMerchant.shop}
                </h2>
                <span
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold shrink-0 ${
                    selectedMerchant.plan === 'Pro Plan'
                      ? 'bg-[#ffeef4] text-[#e8276b]'
                      : 'bg-black/[0.05] text-[#27272a]'
                  }`}
                >
                  {selectedMerchant.plan}
                </span>
              </div>
              <p className="text-[11px] text-[#3f3f46] font-mono truncate">
                {selectedMerchant.name} · {selectedMerchant.phone} · ID {selectedMerchant.id.slice(0, 8)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedMerchant(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#27272a] hover:text-[#121214] bg-[#faf8f9] hover:bg-black/[0.05] border border-black/[0.16] rounded-xl transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>

        {/* Scrollable Modal Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">

        {/* ========================================================================= */}
        {/* 1 & 2. SIDE BY SIDE COMPACT TABLES: LIFECYCLE + OWNER & BUSINESS INFO     */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Left: Account Lifecycle & Billing Overview (Compact Table) */}
          <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-black/[0.16] bg-[#faf8f9] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-1.5 h-4 rounded-full bg-[#e8276b] shrink-0" />
                <h3 className="text-xs font-extrabold text-[#121214] truncate">
                  Account Lifecycle & Billing Overview
                </h3>
              </div>
              <span className="text-[10px] font-semibold text-[#27272a] bg-white px-2 py-0.5 rounded-md border border-black/[0.12] shrink-0">
                Live RDS
              </span>
            </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#faf8f9]/80 border-b border-black/[0.14] text-[#27272a] font-bold text-[10px] uppercase tracking-wider">
                  <tr>
                    <th className="py-2 px-3">Account</th>
                    <th className="py-2 px-3">Value</th>
                    <th className="py-2 px-3 border-l border-black/[0.10]">Metrics</th>
                    <th className="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.10] tabular-nums">
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3 font-medium text-[#3f3f46] whitespace-nowrap">Registered</td>
                    <td className="py-2 px-3 font-semibold text-[#121214] whitespace-nowrap">{selectedMerchant.registeredDate}</td>
                    <td className="py-2 px-3 font-medium text-[#3f3f46] border-l border-black/[0.10] whitespace-nowrap">Revenue</td>
                    <td className="py-2 px-3 text-right font-bold text-[#121214] whitespace-nowrap">{selectedMerchant.totalRevenue}</td>
                  </tr>
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3 font-medium text-[#3f3f46] whitespace-nowrap">Days Active</td>
                    <td className="py-2 px-3 font-bold text-[#e8276b] whitespace-nowrap">{selectedMerchant.daysActive} Days</td>
                    <td className="py-2 px-3 font-medium text-[#3f3f46] border-l border-black/[0.10] whitespace-nowrap">Customers</td>
                    <td className="py-2 px-3 text-right font-semibold text-[#121214] whitespace-nowrap">{selectedMerchant.totalCustomers}</td>
                  </tr>
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3 font-medium text-[#3f3f46] whitespace-nowrap">Plan</td>
                    <td className="py-2 px-3 font-bold text-[#e8276b] whitespace-nowrap">{selectedMerchant.plan}</td>
                    <td className="py-2 px-3 font-medium text-[#3f3f46] border-l border-black/[0.10] whitespace-nowrap">Orders</td>
                    <td className="py-2 px-3 text-right font-semibold text-[#121214] whitespace-nowrap">{selectedMerchant.totalOrders}</td>
                  </tr>
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3 font-medium text-[#3f3f46] whitespace-nowrap">Plan Expiry</td>
                    <td className="py-2 px-3 font-semibold text-[#121214] whitespace-nowrap">{selectedMerchant.planExpiry}</td>
                    <td className="py-2 px-3 font-medium text-[#3f3f46] border-l border-black/[0.10] whitespace-nowrap">Completed</td>
                    <td className="py-2 px-3 text-right font-bold text-[#e8276b] whitespace-nowrap">{selectedMerchant.completedOrders}</td>
                  </tr>
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3 font-medium text-[#3f3f46] whitespace-nowrap">Payment</td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded-md font-bold text-[10px] text-[#e8276b] bg-[#ffeef4]">
                        {selectedMerchant.paymentStatus}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-medium text-[#3f3f46] border-l border-black/[0.10] whitespace-nowrap">Pending</td>
                    <td className="py-2 px-3 text-right font-semibold text-[#121214] whitespace-nowrap">{selectedMerchant.pendingOrders}</td>
                  </tr>
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3 font-medium text-[#3f3f46] whitespace-nowrap">Phone</td>
                    <td className="py-2 px-3 font-mono font-semibold text-[#121214] truncate max-w-[140px]">
                      {selectedMerchant.phone}
                    </td>
                    <td className="py-2 px-3 font-medium text-[#3f3f46] border-l border-black/[0.10] whitespace-nowrap">Cancelled</td>
                    <td className="py-2 px-3 text-right font-bold text-[#a50f45] whitespace-nowrap">{selectedMerchant.cancelledOrders}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Owner and Business Information (Matching Compact Table) */}
          <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-black/[0.16] bg-[#faf8f9] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-3.5 h-3.5 text-[#e8276b] shrink-0" />
                <h3 className="text-xs font-extrabold text-[#121214] truncate">
                  Owner and Business Information
                </h3>
              </div>
              <span className="text-[10px] font-semibold text-[#27272a] bg-white px-2 py-0.5 rounded-md border border-black/[0.12] shrink-0">
                Verified Entity
              </span>
            </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#faf8f9]/80 border-b border-black/[0.14] text-[#27272a] font-bold text-[10px] uppercase tracking-wider">
                  <tr>
                    <th className="py-2 px-3.5 w-[34%]">Profile Field</th>
                    <th className="py-2 px-3.5">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.10]">
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3.5 font-medium text-[#3f3f46] whitespace-nowrap">Owner Name</td>
                    <td className="py-2 px-3.5 font-bold text-[#121214]">{selectedMerchant.name}</td>
                  </tr>
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3.5 font-medium text-[#3f3f46] whitespace-nowrap">Shop / Studio</td>
                    <td className="py-2 px-3.5 font-bold text-[#e8276b]">{selectedMerchant.shop}</td>
                  </tr>
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3.5 font-medium text-[#3f3f46] whitespace-nowrap">Contact Phone</td>
                    <td className="py-2 px-3.5 font-mono font-semibold text-[#121214]">
                      {selectedMerchant.phone}
                      {selectedMerchant.secondaryPhone ? ` · ${selectedMerchant.secondaryPhone}` : ''}
                    </td>
                  </tr>
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3.5 font-medium text-[#3f3f46] whitespace-nowrap">Address</td>
                    <td className="py-2 px-3.5 font-medium text-[#121214] leading-snug">
                      {[selectedMerchant.address, selectedMerchant.location, selectedMerchant.state]
                        .filter(Boolean)
                        .join(', ')}
                      {selectedMerchant.pincode ? `, ${selectedMerchant.pincode}` : ''}
                    </td>
                  </tr>
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3.5 font-medium text-[#3f3f46] whitespace-nowrap">Category</td>
                    <td className="py-2 px-3.5 font-semibold text-[#121214]">{selectedMerchant.businessCategory}</td>
                  </tr>
                  <tr className="hover:bg-[#faf8f9]/70 transition-colors">
                    <td className="py-2 px-3.5 font-medium text-[#3f3f46] whitespace-nowrap">GSTIN & App</td>
                    <td className="py-2 px-3.5 font-mono font-semibold text-[#121214] flex items-center justify-between gap-2">
                      <span className="truncate">{selectedMerchant.gstin || 'N/A'}</span>
                      <span className="text-[10px] font-sans font-semibold text-[#27272a] bg-[#faf8f9] px-1.5 py-0.5 rounded border border-black/[0.12] shrink-0">
                        {selectedMerchant.appVersion}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 3. MANUAL PLAN UPGRADE (COLLAPSED BY DEFAULT) & SUBSCRIPTION SUMMARY      */}
        {/* ========================================================================= */}
        <div className="space-y-4">
          {/* Manual Plan Upgrade Accordion */}
          <div className="bg-white rounded-2xl border border-black/[0.16] overflow-hidden">
            <button
              type="button"
              onClick={() => setIsUpgradeExpanded((prev) => !prev)}
              className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-[#faf8f9] transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#e8276b]" />
                <div>
                  <h3 className="text-sm font-bold text-[#121214]">
                    Manual Plan Upgrade
                  </h3>
                  <p className="text-xs text-[#3f3f46] mt-0.5">
                    Expand to grant or adjust subscription plan and billing period
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#e8276b]">
                  {isUpgradeExpanded ? 'Hide' : 'Open Upgrade'}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#3f3f46] transition-transform duration-200 ${
                    isUpgradeExpanded ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {isUpgradeExpanded && (
              <div className="p-5 border-t border-black/[0.16]">
                {upgradeSuccessMsg && (
                  <div className="mb-4 p-3 bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25 rounded-xl text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-[#e8276b]" />
                    <span>{upgradeSuccessMsg}</span>
                  </div>
                )}

                <form onSubmit={handleUpgradePlanSubmit} className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#71717a] mb-1">
                        Plan
                      </label>
                      <select
                        value={upgradePlan}
                        onChange={(e) => setUpgradePlan(e.target.value)}
                        className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.18] rounded-xl font-semibold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                      >
                        <option value="Pro Plan">Pro Plan (Unlimited Bills + Multi-Staff)</option>
                        <option value="Elite Annual">Elite Annual (Branded App + Custom Domain)</option>
                        <option value="Free Starter Extension">Free Starter Extension</option>
                      </select>
                    </div>

                {/* 2. Duration */}
                <div>
                  <label className="block text-[11px] font-bold text-[#71717a] uppercase mb-1">
                    Duration
                  </label>
                  <select
                    value={upgradeDuration}
                    onChange={(e) => setUpgradeDuration(e.target.value)}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.18] rounded-xl font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                  >
                    <option>1 Month</option>
                    <option>3 Months (Quarterly)</option>
                    <option>6 Months (Bi-annual)</option>
                    <option>1 Year (Annual)</option>
                    <option>2 Years (Multi-Year)</option>
                  </select>
                </div>

                {/* 3. Base Amount */}
                <div>
                  <label className="block text-[11px] font-bold text-[#71717a] uppercase mb-1">
                    Base Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={baseAmount}
                    onChange={(e) => setBaseAmount(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.18] rounded-xl font-mono font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                  />
                </div>

                {/* 4. Discount Type */}
                <div>
                  <label className="block text-[11px] font-bold text-[#71717a] uppercase mb-1">
                    Discount Type
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as 'Percentage' | 'Fixed')}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.18] rounded-xl font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                  >
                    <option value="Percentage">Percentage (%)</option>
                    <option value="Fixed">Fixed Amount (₹)</option>
                  </select>
                </div>

                {/* 5. Discount Value & 6. Discount Amount */}
                <div>
                  <label className="block text-[11px] font-bold text-[#71717a] uppercase mb-1">
                    Discount Value ({discountType === 'Percentage' ? '%' : '₹'})
                  </label>
                  <input
                    type="number"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.18] rounded-xl font-mono font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                  />
                  <div className="text-[10px] text-[#71717a] mt-0.5">
                    Discount Calculated: <strong className="text-[#e8276b]">-₹{discountAmount}</strong>
                  </div>
                </div>

                {/* 7. Final Amount */}
                <div>
                  <label className="block text-[11px] font-bold text-[#71717a] uppercase mb-1">
                    Final Payable Amount
                  </label>
                  <div className="px-3 py-2 bg-[#ffeef4] border border-[#e8276b]/20 rounded-xl font-black text-sm text-[#e8276b]">
                    ₹{finalAmount.toLocaleString()}
                  </div>
                </div>

                {/* 8. Note */}
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[#71717a] uppercase mb-1">
                    Admin Approval Note
                  </label>
                  <input
                    type="text"
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Enter reason for upgrade or discount concession..."
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.18] rounded-xl text-[#121214] focus:outline-none focus:border-[#e8276b]"
                  />
                </div>

                {/* 9. Payment Type & 10. Payment Status */}
                <div>
                  <label className="block text-[11px] font-bold text-[#71717a] uppercase mb-1">
                    Payment Type
                  </label>
                  <select
                    value={paymentType}
                    onChange={(e) => setPaymentType(e.target.value)}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.18] rounded-xl font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                  >
                    <option>UPI QR Payment</option>
                    <option>Bank NEFT / IMPS</option>
                    <option>Razorpay Link</option>
                    <option>Direct Cash Collection</option>
                    <option>Complimentary / Founder Waiver</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#71717a] uppercase mb-1">
                    Payment Status
                  </label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value)}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.18] rounded-xl font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                  >
                    <option>Completed</option>
                    <option>Pending Verification</option>
                    <option>Waived</option>
                  </select>
                </div>

                {/* 11. Subscription Start & 12. Subscription End */}
                <div>
                  <label className="block text-[11px] font-bold text-[#71717a] uppercase mb-1">
                    Subscription Start
                  </label>
                  <input
                    type="date"
                    value={subStart}
                    onChange={(e) => setSubStart(e.target.value)}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.18] rounded-xl font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#71717a] uppercase mb-1">
                    Subscription End
                  </label>
                  <input
                    type="date"
                    value={subEnd}
                    onChange={(e) => setSubEnd(e.target.value)}
                    className="w-full px-3 py-2 bg-[#faf8f9] border border-black/[0.18] rounded-xl font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                  />
                </div>
              </div>

              {/* Upgrade Plan Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={upgradingPlan}
                  className="px-5 py-2.5 bg-[#e8276b] hover:bg-[#c71957] disabled:opacity-60 text-white font-semibold rounded-xl transition-colors"
                >
                  {upgradingPlan ? 'Saving to RDS...' : 'Upgrade Plan'}
                </button>
              </div>
            </form>
              </div>
            )}
          </div>

          {/* Compact Current Subscription Strip */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-black/[0.16]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-black/[0.16]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#e8276b]" />
                <h3 className="text-sm font-bold text-[#121214]">Current Subscription</h3>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b]">
                  {selectedMerchant.plan}
                </span>
              </div>
              {!isEditingSub && (
                <button
                  type="button"
                  onClick={() => setIsEditingSub(true)}
                  className="px-3 py-1.5 text-xs font-bold text-[#121214] bg-[#faf8f9] hover:bg-black/[0.05] border border-black/[0.18] rounded-xl transition-colors inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#3f3f46]" />
                  <span>Edit Subscription</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="px-3 py-2.5 bg-[#faf8f9] rounded-xl border border-black/[0.16]">
                <div className="text-[11px] font-medium text-[#3f3f46]">Active Plan</div>
                <div className="text-sm font-bold text-[#121214] mt-0.5">{selectedMerchant.plan}</div>
                <div className="text-[11px] text-[#e8276b] font-semibold mt-0.5">
                  Valid till: {selectedMerchant.planExpiry}
                </div>
              </div>
              <div className="px-3 py-2.5 bg-[#faf8f9] rounded-xl border border-black/[0.16] flex flex-col justify-center">
                <div className="text-[11px] font-medium text-[#3f3f46]">Payment Status</div>
                <div className="text-sm font-bold text-[#121214] mt-0.5">{selectedMerchant.paymentStatus}</div>
              </div>
              <div className="px-3 py-2.5 bg-[#faf8f9] rounded-xl border border-black/[0.16] flex flex-col justify-center">
                <div className="text-[11px] font-medium text-[#3f3f46]">Shop Reference</div>
                <div className="text-sm font-mono font-bold text-[#121214] mt-0.5">
                  {selectedMerchant.id.slice(0, 8).toUpperCase()}
                </div>
              </div>
              <div className="px-3 py-2.5 bg-[#faf8f9] rounded-xl border border-black/[0.16] flex flex-col justify-center">
                <div className="text-[11px] font-medium text-[#3f3f46]">Platform</div>
                <div className="text-sm font-bold text-[#121214] mt-0.5">{selectedMerchant.platform}</div>
              </div>
            </div>

            {isEditingSub && (
              <div className="mt-3 p-3 bg-[#faf8f9] rounded-xl border border-black/[0.16] flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-[#3f3f46] mb-1">Adjust Expiry Date</label>
                  <input
                    type="date"
                    defaultValue="2027-09-14"
                    className="px-2.5 py-1.5 bg-white border border-black/[0.18] rounded-lg text-xs font-bold text-[#121214]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingSub(false)}
                    className="px-3 py-1.5 bg-[#121214] text-white rounded-lg text-xs font-bold"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingSub(false)}
                    className="px-2.5 py-1.5 text-xs font-semibold text-[#3f3f46] hover:text-[#121214]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="mt-3 pt-2.5 border-t border-black/[0.12] text-[10px] text-[#3f3f46]">
              Plan changes update billing caps instantly in Shilpi mobile app.
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 4. FULL WIDTH CALL RESPONSES & ADMIN NOTES                                */}
        {/* ========================================================================= */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4 pb-3 border-b border-black/[0.16]">
            <div>
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#e8276b]" />
                <h3 className="text-sm sm:text-base font-extrabold text-[#121214]">
                  Call Responses & Admin Notes
                </h3>
              </div>
              <p className="text-xs text-[#3f3f46] mt-0.5">
                Tele outreach, demo status, feedback, and follow up reminders.
              </p>
            </div>

            <button
              type="button"
              onClick={handleToggleAddResponse}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#121214] hover:bg-[#e8276b] rounded-xl transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddResponse ? 'Close Form' : 'Add Response'}</span>
            </button>
          </div>

          {callLogFeedbackMsg && !showAddResponse && (
            <div className="mb-3 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
              {callLogFeedbackMsg}
            </div>
          )}

          {/* Conditional Container for Adding Response */}
          {showAddResponse && (
            <div className="p-4 mb-5 rounded-2xl bg-[#faf8f9] border border-[#e8276b]/25 space-y-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#121214] flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-[#e8276b]" />
                  <span>Log Merchant Outreach</span>
                </div>

                {callStatus === 'Answered' && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#e8276b]/25">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isTimerRunning ? 'bg-[#e8276b] animate-pulse' : 'bg-slate-400'
                      }`}
                    />
                    <span className="text-[11px] font-medium text-[#3f3f46]">Talk Timer</span>
                    <span className="font-mono text-sm font-bold text-[#121214] tabular-nums">
                      {formatTalkTimer(callDurationSeconds)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsTimerRunning((r) => !r)}
                      className="p-1 rounded-lg hover:bg-[#faf8f9] text-[#3f3f46] hover:text-[#121214]"
                      title={isTimerRunning ? 'Pause timer' : 'Resume timer'}
                    >
                      {isTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCallDurationSeconds(0)}
                      className="p-1 rounded-lg hover:bg-[#faf8f9] text-[#3f3f46] hover:text-[#121214]"
                      title="Reset timer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Call Status Selector */}
              <div>
                <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1.5">
                  Call Status
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {(['Answered', 'No Answer', 'Not Reachable'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => {
                        setCallStatus(status);
                        setIsTimerRunning(status === 'Answered');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                        callStatus === status
                          ? 'bg-[#121214] text-white'
                          : 'bg-white text-[#27272a] border border-black/[0.16] hover:text-[#121214]'
                      }`}
                    >
                      {status === 'Answered' && <PhoneCall className="w-3 h-3 inline mr-1 text-[#e8276b]" />}
                      {status === 'No Answer' && <PhoneOff className="w-3 h-3 inline mr-1" />}
                      {status === 'Not Reachable' && <PhoneMissed className="w-3 h-3 inline mr-1 text-[#a50f45]" />}
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {callStatus === 'Answered' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Response
                    </label>
                    <select
                      value={responseNature}
                      onChange={(e) => setResponseNature(e.target.value as 'Positive' | 'Negative')}
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                    >
                      <option value="Positive">Positive Response</option>
                      <option value="Negative">Negative Response</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      How did you hear about Shilpi?
                    </label>
                    <select
                      value={howHeard}
                      onChange={(e) => setHowHeard(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                    >
                      <option>Instagram Reels Bridal Ad</option>
                      <option>Beauty Studio / Artist Referral</option>
                      <option>Google Search (Bridal Billing App)</option>
                      <option>WhatsApp Click to Chat</option>
                      <option>Beauty Expo / Trade Meet</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Demo Status
                    </label>
                    <select
                      value={demoStatus}
                      onChange={(e) => setDemoStatus(e.target.value as any)}
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                    >
                      <option value="WhatsApp Demo">WhatsApp Demo Given</option>
                      <option value="Call Demo">Call Demo Completed</option>
                      <option value="No Demo">No Demo Requested</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Which service are you doing?
                    </label>
                    <input
                      type="text"
                      value={serviceDoing}
                      onChange={(e) => setServiceDoing(e.target.value)}
                      placeholder="e.g. Bridal Makeup, Draping..."
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl font-bold text-[#121214] focus:outline-none focus:border-[#e8276b]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Internal Admin Notes
                    </label>
                    <textarea
                      rows={2}
                      value={callNote}
                      onChange={(e) => setCallNote(e.target.value)}
                      placeholder="Detail interaction, questions asked, features requested..."
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl text-[#121214] focus:outline-none focus:border-[#e8276b]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Customer Feedback (Direct Quote)
                    </label>
                    <input
                      type="text"
                      value={customerFeedback}
                      onChange={(e) => setCustomerFeedback(e.target.value)}
                      placeholder="Client's exact words or impressions..."
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl text-[#121214] focus:outline-none focus:border-[#e8276b]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Response Date
                    </label>
                    <input
                      type="date"
                      value={responseDate}
                      onChange={(e) => setResponseDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl font-bold text-[#121214]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Reported By
                    </label>
                    <input
                      type="text"
                      value={signedInActorLabel}
                      readOnly
                      className="w-full px-3 py-2 bg-[#f4f4f5] border border-black/[0.16] rounded-xl font-semibold text-[#121214] cursor-not-allowed"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Schedule Follow up Date
                    </label>
                    <input
                      type="date"
                      value={scheduleFollowUp}
                      onChange={(e) => setScheduleFollowUp(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl font-bold text-[#121214]"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Notes
                    </label>
                    <textarea
                      rows={2}
                      value={callNote}
                      onChange={(e) => setCallNote(e.target.value)}
                      placeholder={
                        callStatus === 'No Answer'
                          ? 'Phone rang with no response; left WhatsApp follow up ping...'
                          : 'Number switched off / network error; queued for retry tomorrow...'
                      }
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl text-[#121214] focus:outline-none focus:border-[#e8276b]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Response Date
                    </label>
                    <input
                      type="date"
                      value={responseDate}
                      onChange={(e) => setResponseDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl font-bold text-[#121214]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Reported By
                    </label>
                    <input
                      type="text"
                      value={signedInActorLabel}
                      readOnly
                      className="w-full px-3 py-2 bg-[#f4f4f5] border border-black/[0.16] rounded-xl font-semibold text-[#121214] cursor-not-allowed"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#3f3f46] uppercase mb-1">
                      Schedule Follow up Date
                    </label>
                    <input
                      type="date"
                      value={scheduleFollowUp}
                      onChange={(e) => setScheduleFollowUp(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-black/[0.18] rounded-xl font-bold text-[#121214]"
                    />
                  </div>
                </div>
              )}

              <div className="pt-1 flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  disabled={savingCallLog}
                  onClick={handleSaveResponse}
                  className="px-5 py-2 bg-[#121214] hover:bg-[#e8276b] disabled:opacity-60 text-white font-semibold rounded-xl transition-colors"
                >
                  {savingCallLog ? 'Saving Call Log...' : 'Save Call Log'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddResponse(false);
                    setIsTimerRunning(false);
                  }}
                  className="px-3 py-2 text-[#3f3f46] hover:text-[#121214] font-semibold"
                >
                  Cancel
                </button>
                {callLogFeedbackMsg && (
                  <span className="text-xs font-medium text-[#e8276b]">{callLogFeedbackMsg}</span>
                )}
              </div>
            </div>
          )}

          {/* Past Responses List */}
          <div>
            <div className="text-[11px] font-bold text-[#3f3f46] mb-3 flex items-center justify-between">
              <span>Interaction History ({pastResponses.length} Logs)</span>
            </div>

            <div className="space-y-2.5">
              {pastResponses.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#faf8f9] border border-black/[0.16] text-xs text-[#3f3f46]">
                  No call responses logged for this shop yet.
                </div>
              ) : (
                pastResponses.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl bg-[#faf8f9] border border-black/[0.16] text-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            item.callStatus === 'Answered'
                              ? 'bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25'
                              : item.callStatus === 'No Answer'
                              ? 'bg-black/[0.06] text-[#121214] border border-black/[0.14]'
                              : 'bg-[#ffeef4] text-[#a50f45] border border-[#e8276b]/30'
                          }`}
                        >
                          {item.callStatus}
                        </span>
                        {item.responseType && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/[0.05] text-[#121214]">
                            {item.responseType} Response
                          </span>
                        )}
                        {typeof item.durationSeconds === 'number' && item.durationSeconds > 0 && (
                          <span className="text-[10px] font-mono font-semibold text-[#121214] bg-white border border-black/[0.16] px-2 py-0.5 rounded-md tabular-nums">
                            Duration: {formatTalkTimer(item.durationSeconds)}
                          </span>
                        )}
                        {item.demoStatus && (
                          <span className="text-[10px] text-[#3f3f46] bg-black/[0.04] px-2 py-0.5 rounded-md font-medium">
                            {item.demoStatus}
                          </span>
                        )}
                      </div>

                      <div className="text-[#121214] font-semibold mt-1">{item.notes}</div>

                      {item.feedback && (
                        <div className="text-[11px] text-[#3f3f46] italic">
                          &quot;{item.feedback}&quot;
                        </div>
                      )}

                      {item.serviceDoing && (
                        <div className="text-[11px] text-[#3f3f46]">
                          Service Core: <strong className="text-[#121214]">{item.serviceDoing}</strong>
                        </div>
                      )}
                    </div>

                    <div className="text-[11px] text-[#3f3f46] sm:text-right shrink-0">
                      <div className="font-medium">{item.responseDate}</div>
                      <div className="font-bold text-[#121214] mt-0.5">{item.reportedBy}</div>
                      {item.scheduleFollowUp && (
                        <div className="text-[#e8276b] font-semibold mt-1">
                          Follow up: {item.scheduleFollowUp}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 5. STUDIO RECORDS BELOW: PACKAGES CATALOG, ORDERS HISTORY & APPOINTMENTS  */}
        {/* ========================================================================= */}
        <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden divide-y divide-black/[0.12]">
          {/* 1. Packages Catalog (Collapsed by default) */}
          <div>
            <button
              type="button"
              onClick={() => setIsCatalogExpanded(!isCatalogExpanded)}
              className="w-full p-4 sm:px-5 flex items-center justify-between text-left hover:bg-[#faf8f9] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Scissors className="w-4 h-4 text-[#e8276b] shrink-0" />
                <div className="min-w-0">
                  <h4 className="text-sm font-extrabold text-[#121214]">
                    Packages Catalog
                  </h4>
                  <p className="text-xs text-[#3f3f46] truncate mt-0.5">
                    Click to expand and review studio services and bundled packages.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs font-bold text-[#121214] bg-[#faf8f9] px-2.5 py-1 rounded-md border border-black/[0.14]">
                  {selectedShopDetails?.packages.length ?? 0} Items
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#3f3f46] transition-transform duration-200 ${
                    isCatalogExpanded ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {isCatalogExpanded && (
              <div className="p-4 sm:p-5 border-t border-black/[0.12] bg-[#faf8f9]/50 space-y-4">
                <div>
                  <div className="text-[11px] font-bold text-[#27272a] uppercase tracking-wider mb-2">
                    Services ({selectedShopDetails?.packages.length ?? 0})
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-black/[0.14] bg-white">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[#faf8f9] text-[#27272a] font-bold text-[10px] uppercase border-b border-black/[0.12]">
                        <tr>
                          <th className="py-2.5 px-3">Service Name</th>
                          <th className="py-2.5 px-3">Category</th>
                          <th className="py-2.5 px-3 text-center">Duration</th>
                          <th className="py-2.5 px-3 text-right">Standard Rate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.10] tabular-nums">
                        {loadingShopDetails ? (
                          <tr>
                            <td colSpan={4} className="py-5 text-center text-[#3f3f46]">
                              Loading services from AWS RDS...
                            </td>
                          </tr>
                        ) : !selectedShopDetails || selectedShopDetails.packages.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-5 text-center text-[#3f3f46]">
                              No services configured yet.
                            </td>
                          </tr>
                        ) : (
                          selectedShopDetails.packages.map((pkg) => (
                            <tr key={pkg.id} className="hover:bg-[#faf8f9]/60">
                              <td className="py-2.5 px-3 font-semibold text-[#121214]">{pkg.name}</td>
                              <td className="py-2.5 px-3 text-[#3f3f46] capitalize">{pkg.serviceType}</td>
                              <td className="py-2.5 px-3 text-center font-mono text-[#121214]">{pkg.durationMinutes} mins</td>
                              <td className="py-2.5 px-3 text-right font-bold text-[#121214]">₹{pkg.priceINR.toLocaleString('en-IN')}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-[#27272a] uppercase tracking-wider mb-2">
                    Bundled Combo Packages ({selectedShopDetails?.packages.filter((p) => p.serviceType === 'combo').length ?? 0})
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-black/[0.14] bg-white">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[#faf8f9] text-[#27272a] font-bold text-[10px] uppercase border-b border-black/[0.12]">
                        <tr>
                          <th className="py-2.5 px-3">Package Title</th>
                          <th className="py-2.5 px-3">Category</th>
                          <th className="py-2.5 px-3 text-center">Duration</th>
                          <th className="py-2.5 px-3 text-right">Package Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.10] tabular-nums">
                        {(selectedShopDetails?.packages.filter((p) => p.serviceType === 'combo') || []).length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-5 text-center text-[#3f3f46]">
                              No combo packages configured yet.
                            </td>
                          </tr>
                        ) : (
                          selectedShopDetails!.packages
                            .filter((p) => p.serviceType === 'combo')
                            .map((pkg) => (
                              <tr key={pkg.id} className="hover:bg-[#faf8f9]/60">
                                <td className="py-2.5 px-3 font-semibold text-[#121214]">{pkg.name}</td>
                                <td className="py-2.5 px-3 text-[#3f3f46] capitalize">{pkg.serviceType}</td>
                                <td className="py-2.5 px-3 text-center font-mono text-[#121214]">{pkg.durationMinutes} mins</td>
                                <td className="py-2.5 px-3 text-right font-bold text-[#e8276b]">₹{pkg.priceINR.toLocaleString('en-IN')}</td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. Orders History (Collapsed by default) */}
          <div>
            <button
              type="button"
              onClick={() => setIsOrdersExpanded((prev) => !prev)}
              className="w-full p-4 sm:px-5 flex items-center justify-between text-left hover:bg-[#faf8f9] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <ShoppingBag className="w-4 h-4 text-[#e8276b] shrink-0" />
                <div className="min-w-0">
                  <h4 className="text-sm font-extrabold text-[#121214]">
                    Orders History
                  </h4>
                  <p className="text-xs text-[#3f3f46] truncate mt-0.5">
                    Click to expand and review studio bills and payment modes.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs font-bold text-[#121214] bg-[#faf8f9] px-2.5 py-1 rounded-md border border-black/[0.14]">
                  {selectedShopDetails ? selectedShopDetails.bookings.length : selectedMerchant.totalOrders} Total Bills
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#3f3f46] transition-transform duration-200 ${
                    isOrdersExpanded ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {isOrdersExpanded && (
              <div className="p-4 sm:p-5 border-t border-black/[0.12] bg-[#faf8f9]/50">
                <div className="overflow-x-auto max-h-[300px] overflow-y-auto rounded-xl border border-black/[0.14] bg-white">
                  <table className="w-full text-left border-collapse text-xs min-w-[640px]">
                    <thead className="bg-[#faf8f9] border-b border-black/[0.12] text-[#27272a] font-bold text-[10px] uppercase">
                      <tr>
                        <th className="py-2.5 px-4">Booking #</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Client Name</th>
                        <th className="py-2.5 px-3">Service Rendered</th>
                        <th className="py-2.5 px-3 text-center">Payment Mode</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                        <th className="py-2.5 px-4 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.10] tabular-nums">
                      {loadingShopDetails ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-[#3f3f46]">
                            Loading studio orders from AWS RDS...
                          </td>
                        </tr>
                      ) : !selectedShopDetails || selectedShopDetails.bookings.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-[#3f3f46]">
                            No bookings recorded for this studio yet.
                          </td>
                        </tr>
                      ) : (
                        selectedShopDetails.bookings.map((bk) => (
                          <tr key={bk.id} className="hover:bg-[#faf8f9]/60">
                            <td className="py-2.5 px-4 font-mono font-bold text-[#e8276b] whitespace-nowrap">
                              #{bk.id.slice(0, 6).toUpperCase()}
                            </td>
                            <td className="py-2.5 px-3 text-[#3f3f46] whitespace-nowrap">{bk.bookingDate}</td>
                            <td className="py-2.5 px-3 font-bold text-[#121214]">{bk.clientName}</td>
                            <td className="py-2.5 px-3 text-[#121214]">{bk.serviceTitles}</td>
                            <td className="py-2.5 px-3 text-center font-bold text-[#121214] uppercase text-[10px]">{bk.paymentMode}</td>
                            <td className="py-2.5 px-3 text-center">
                              <span className="px-2 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b] font-bold text-[10px] capitalize">
                                {bk.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-[#121214] whitespace-nowrap">
                              ₹{bk.totalAmountINR.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* 3. Scheduled Appointments (Collapsed by default, View Only) */}
          <div>
            <button
              type="button"
              onClick={() => setIsAppointmentsExpanded((prev) => !prev)}
              className="w-full p-4 sm:px-5 flex items-center justify-between text-left hover:bg-[#faf8f9] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CalendarPlus className="w-4 h-4 text-[#121214] shrink-0" />
                <div className="min-w-0">
                  <h4 className="text-sm font-extrabold text-[#121214]">
                    Scheduled Appointments
                  </h4>
                  <p className="text-xs text-[#3f3f46] truncate mt-0.5">
                    Click to expand and view upcoming bookings and confirmed sessions.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs font-bold text-[#121214] bg-[#faf8f9] px-2.5 py-1 rounded-md border border-black/[0.14]">
                  {(selectedShopDetails?.bookings || []).filter(
                    (b) => b.status === 'confirmed' || b.status === 'enquiry' || b.status === 'in_progress'
                  ).length}{' '}
                  Upcoming
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#3f3f46] transition-transform duration-200 ${
                    isAppointmentsExpanded ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {isAppointmentsExpanded && (
              <div className="p-4 sm:p-5 border-t border-black/[0.12] bg-[#faf8f9]/50 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[280px] overflow-y-auto text-xs">
                {(() => {
                  const upcoming = (selectedShopDetails?.bookings || []).filter(
                    (b) => b.status === 'confirmed' || b.status === 'enquiry' || b.status === 'in_progress'
                  );
                  if (upcoming.length === 0) {
                    return (
                      <div className="sm:col-span-2 p-5 text-center text-xs text-[#3f3f46] bg-white rounded-xl border border-black/[0.14]">
                        {loadingShopDetails ? 'Loading appointments...' : 'No pending or upcoming appointments for this studio.'}
                      </div>
                    );
                  }
                  return upcoming.map((bk) => (
                    <div key={bk.id} className="p-3.5 rounded-xl bg-white border border-black/[0.14] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-[#121214] truncate">{bk.clientName}</div>
                        <div className="text-[11px] text-[#3f3f46] mt-0.5">
                          {bk.bookingDate} &middot; {bk.clientPhone}
                        </div>
                        <div className="text-[11px] text-[#e8276b] font-semibold mt-0.5 truncate">
                          {bk.serviceTitles}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#ffeef4] text-[#e8276b] font-bold text-[10px] border border-[#e8276b]/25 capitalize shrink-0">
                        {bk.status}
                      </span>
                    </div>
                  ));
                })()}
              </div>
            )}
          </div>
        </div>
        </div>
      </div>
    </div>
  ) : null;

  // =========================================================================
  // DEFAULT VIEW: MERCHANT OVERVIEW LIST WITH PILLS & SHOP TABLE
  // =========================================================================
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-black/[0.16]">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#121214] tracking-tight">Overview</h1>
          <p className="text-xs text-[#71717a] mt-0.5">
            Monitor beauty studio accounts, activity states, 100 sales quotas, customer volumes, and bridal billing health.
          </p>
        </div>

        {/* Search Input Bar */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#71717a] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search shop, name, phone, city..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-black/[0.18] rounded-xl text-[#121214] placeholder-[#71717a] focus:outline-none focus:border-[#e8276b] transition-all shadow-2xs"
          />
        </div>
      </div>

      {/* 1. MERCHANT FILTERS PILLS SECTION AS REQUESTED */}
      <div className="bg-white rounded-2xl p-4 border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex items-center gap-2 mb-3">
          <Tag className="w-4 h-4 text-[#e8276b]" />
          <h2 className="text-xs font-black text-[#121214] uppercase tracking-wider">
            Merchant Filters
          </h2>
          <span className="text-[10px] text-[#71717a] font-normal">
            (Select pill to isolate matching beauty studio cohorts)
          </span>
        </div>

        {/* Pills Grid */}
        <div className="flex flex-wrap gap-1.5">
          {filterPills.map((pill) => {
            const isSelected = activePill === pill;
            return (
              <button
                key={pill}
                type="button"
                onClick={() => setActivePill(pill)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#121214] text-white shadow-sm'
                    : 'bg-[#faf8f9] text-[#52525b] border border-black/[0.16] hover:text-[#121214] hover:bg-black/[0.04]'
                }`}
              >
                <span>{pill}</span>
                {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-[#ff4f76]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. MAIN TABLE: Name, Shop, Phone, Location, Registered Date, Platform, Activity, Plan, Response, 100 Sales Quota, Total Sales, Total Bills */}
      <div className="bg-white rounded-2xl border border-black/[0.16] shadow-[0_1px_3px_rgba(0,0,0,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-black/[0.16] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-[#121214]">
              Merchant Account Registry ({filteredMerchants.length} Records)
            </h3>
            <p className="text-xs text-[#71717a] mt-0.5">
              Tip: Click or touch any <span className="text-[#e8276b] font-bold">Shop Name</span> below to open their full details, manual upgrade, and invoice table.
            </p>
          </div>
          <div className="text-xs font-bold text-[#71717a] bg-[#faf8f9] px-3 py-1 rounded-lg border border-black/[0.16] self-start sm:self-auto">
            Filter: <strong className="text-[#121214]">{activePill}</strong>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[1080px]">
            <thead className="bg-[#faf8f9] border-b border-black/[0.16] text-[#71717a] font-bold text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3.5 px-5">Name</th>
                <th className="py-3.5 px-5">Shop</th>
                <th className="py-3.5 px-4">Phone</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Registered Date</th>
                <th className="py-3.5 px-3 text-center">Platform</th>
                <th className="py-3.5 px-3 text-center">Activity Today</th>
                <th className="py-3.5 px-3 text-center">Plan</th>
                <th className="py-3.5 px-3 text-center">Response</th>
                <th className="py-3.5 px-5 w-44 text-center">100 Sales Quota</th>
                <th className="py-3.5 px-4 text-right">Total Sales</th>
                <th className="py-3.5 px-5 text-right">Total Bills</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.12]">
              {filteredMerchants.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-xs text-[#71717a]">
                    No merchants match the selected filter &quot;{activePill}&quot;.
                  </td>
                </tr>
              ) : (
                filteredMerchants.map((m) => {
                  const quotaPct = Math.min(100, Math.round((m.salesQuotaCompleted / 100) * 100));
                  return (
                    <tr key={m.id} className="hover:bg-[#faf8f9]/70 transition-colors group">
                      {/* Name */}
                      <td className="py-3.5 px-5 font-bold text-[#121214] whitespace-nowrap">
                        {m.name}
                      </td>

                      {/* Shop Name (Underlined on touch/hover, click to go to details page) */}
                      <td className="py-3.5 px-5">
                        <button
                          type="button"
                          onClick={() => setSelectedMerchant(m)}
                          className="font-black text-[#121214] hover:text-[#e8276b] hover:underline cursor-pointer transition-colors text-left flex items-center gap-1 group/shop"
                          title="Touch to view shop details, address, and invoices"
                        >
                          <span className="underline decoration-[#e8276b]/40 underline-offset-2 group-hover/shop:decoration-[#e8276b]">
                            {m.shop}
                          </span>
                          <ExternalLink className="w-3 h-3 text-[#e8276b] opacity-0 group-hover/shop:opacity-100 transition-opacity shrink-0" />
                        </button>
                      </td>

                      {/* Phone */}
                      <td className="py-3.5 px-4 font-mono text-[#71717a] whitespace-nowrap">
                        {m.phone}
                      </td>

                      {/* Location */}
                      <td className="py-3.5 px-4 text-[#71717a] whitespace-nowrap">
                        {m.location}, {m.state}
                      </td>

                      {/* Registered Date */}
                      <td className="py-3.5 px-4 text-[#71717a] whitespace-nowrap">
                        {m.registeredDate}
                      </td>

                      {/* Platform */}
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            m.platform === 'iOS'
                              ? 'bg-black text-white'
                              : 'bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25'
                          }`}
                        >
                          {m.platform}
                        </span>
                      </td>

                      {/* Activity Today */}
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            m.activityToday === 'Active'
                              ? 'bg-[#ffeef4] text-[#e8276b] border border-[#e8276b]/25'
                              : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              m.activityToday === 'Active' ? 'bg-[#e8276b]' : 'bg-zinc-400'
                            }`}
                          />
                          {m.activityToday}
                        </span>
                      </td>

                      {/* Plan */}
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            m.plan === 'Pro Plan'
                              ? 'bg-[#e8276b]/10 text-[#e8276b] border border-[#e8276b]/20'
                              : 'bg-black/[0.04] text-[#71717a] border border-black/[0.16]'
                          }`}
                        >
                          {m.plan}
                        </span>
                      </td>

                      {/* Response */}
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            m.response === 'Positive'
                              ? 'bg-[#ffeef4] text-[#e8276b]'
                              : m.response === 'Negative'
                              ? 'bg-[#ffeef4] text-[#a50f45]'
                              : 'bg-black/[0.04] text-[#121214]'
                          }`}
                        >
                          {m.response}
                        </span>
                      </td>

                      {/* 100 Sales Quota */}
                      <td className="py-3.5 px-5">
                        <div className="w-full">
                          <div className="flex justify-between text-[10px] font-bold mb-1">
                            <span className="text-[#121214]">{m.salesQuotaCompleted} / 100</span>
                            <span className="text-[#e8276b]">{quotaPct}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-black/[0.06] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#ff4f76] to-[#e8276b] rounded-full"
                              style={{ width: `${quotaPct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Total Sales */}
                      <td className="py-3.5 px-4 text-right font-black text-[#121214]">
                        {m.totalRevenue}
                      </td>

                      {/* Total Bills */}
                      <td className="py-3.5 px-5 text-right font-mono font-bold text-[#e8276b]">
                        {m.totalBills} bills
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="p-4 bg-[#faf8f9] border-t border-black/[0.16] flex flex-col sm:flex-row sm:items-center justify-between text-xs text-[#71717a] gap-2">
          <span>
            Displaying <strong className="text-[#121214]">{filteredMerchants.length}</strong> active beauty studio & makeover profiles.
          </span>
          <span className="text-[11px] font-semibold text-[#e8276b]">Touch any shop name to open its overview card</span>
        </div>
      </div>

      {merchantModal}
    </div>
  );
}
