import React, { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import Head from 'next/head';
import dynamic from 'next/dynamic';
import {
  Menu,
  X,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import AdminLoginView from '@/components/AdminLoginView';
import { prefetchDashboardData } from '@/lib/api';
import AdminSidebar, { AdminSectionId, ADMIN_NAV_GROUPS } from '@/components/AdminSidebar';

const ViewFallback = () => (
  <div className="p-8 bg-white rounded-2xl border border-black/[0.06] text-xs font-bold text-[#71717a] animate-pulse">
    Loading console module...
  </div>
);

const FounderDashboardView = dynamic(() => import('@/components/FounderDashboardView'), { loading: ViewFallback });
const ProductAnalyticsView = dynamic(() => import('@/components/ProductAnalyticsView'), { loading: ViewFallback });
const DailyUserMetricsView = dynamic(() => import('@/components/DailyUserMetricsView'), { loading: ViewFallback });
const DailyOrderMetricsView = dynamic(() => import('@/components/DailyOrderMetricsView'), { loading: ViewFallback });
const RevenueTrendView = dynamic(() => import('@/components/RevenueTrendView'), { loading: ViewFallback });
const SpendOnAdsView = dynamic(() => import('@/components/SpendOnAdsView'), { loading: ViewFallback });
const OverviewView = dynamic(() => import('@/components/OverviewView'), { loading: ViewFallback });
const CustomerTrackingView = dynamic(() => import('@/components/CustomerTrackingView'), { loading: ViewFallback });
const IncompleteSignupsView = dynamic(() => import('@/components/IncompleteSignupsView'), { loading: ViewFallback });
const DeletedUsersView = dynamic(() => import('@/components/DeletedUsersView'), { loading: ViewFallback });
const TouchHeatmapView = dynamic(() => import('@/components/TouchHeatmapView'), { loading: ViewFallback });
const AppBugsView = dynamic(() => import('@/components/AppBugsView'), { loading: ViewFallback });
const SubscriptionQuartersView = dynamic(() => import('@/components/SubscriptionQuartersView'), { loading: ViewFallback });
const ActivityLogsView = dynamic(() => import('@/components/ActivityLogsView'), { loading: ViewFallback });
const UserDetailsView = dynamic(() => import('@/components/UserDetailsView'), { loading: ViewFallback });
const PaymentHistoryView = dynamic(() => import('@/components/PaymentHistoryView'), { loading: ViewFallback });
const ShopHealthAnalyticsView = dynamic(() => import('@/components/ShopHealthAnalyticsView'), { loading: ViewFallback });
const InAppPopupsView = dynamic(() => import('@/components/InAppPopupsView'), { loading: ViewFallback });
const PushBroadcastView = dynamic(() => import('@/components/PushBroadcastView'), { loading: ViewFallback });
const SupportDeskView = dynamic(() => import('@/components/SupportDeskView'), { loading: ViewFallback });
const PlaceholderView = dynamic(() => import('@/components/PlaceholderView'), { loading: ViewFallback });

export interface ConsoleUser {
  email: string;
  name?: string;
  role: string;
  accessLevel?: string;
  permissions?: string[];
}

export default function ShilpiAdminDashboard() {
  const [authChecking, setAuthChecking] = useState(true);
  const [adminUser, setAdminUser] = useState<ConsoleUser | null>(null);
  const [activeSection, setActiveSection] = useState<AdminSectionId>('founder-dashboard');
  const [selectedOverviewShopId, setSelectedOverviewShopId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mainStageRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mainStageRef.current || !adminUser) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        mainStageRef.current,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }
      );
    }, mainStageRef);
    return () => ctx.revert();
  }, [activeSection, adminUser]);

  const applyFirstAllowedSection = (user: ConsoleUser) => {
    if (user.accessLevel && user.accessLevel !== 'Full Access' && user.permissions && user.permissions.length > 0) {
      setActiveSection(user.permissions[0] as AdminSectionId);
    }
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          if (data?.authenticated && data?.user) {
            await Promise.race([
              prefetchDashboardData(),
              new Promise((r) => setTimeout(r, 800)),
            ]);
            setAdminUser(data.user);
            applyFirstAllowedSection(data.user);
          }
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecking(false));
  }, []);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAdminUser(null);
  };

  if (authChecking) {
    return (
      <>
        <Head>
          <title>Shilpi Operations Console</title>
        </Head>
        <div className="min-h-screen bg-[#faf8f9] flex items-center justify-center">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#ff4f76] via-[#e8276b] to-[#b80f4b] p-0.5 flex items-center justify-center animate-pulse shadow-md shadow-[#e8276b]/25">
            <img
              src="/favicon.png"
              alt="Shilpi Logo"
              className="w-full h-full object-cover rounded-[14px]"
            />
          </div>
        </div>
      </>
    );
  }

  if (!adminUser) {
    return (
      <>
        <Head>
          <title>Sign In · Shilpi Operations Console</title>
        </Head>
        <AdminLoginView
          onSuccess={(user: ConsoleUser) => {
            setAdminUser(user);
            applyFirstAllowedSection(user);
            prefetchDashboardData();
          }}
        />
      </>
    );
  }

  // Find label for current breadcrumb
  let activeLabel = 'Founder Dashboard';
  for (const g of ADMIN_NAV_GROUPS) {
    const item = g.items.find((i) => i.id === activeSection);
    if (item) {
      activeLabel = item.label;
      break;
    }
    for (const parent of g.items) {
      if (parent.children) {
        const child = parent.children.find((c) => c.id === activeSection);
        if (child) {
          activeLabel = `${parent.label} / ${child.label}`;
          break;
        }
      }
    }
  }
  if (activeSection === 'privacy-policy') {
    activeLabel = 'Privacy Policy';
  }

  return (
    <>
      <Head>
        <title>{activeLabel} · Shilpi Operations Console</title>
        <meta name="description" content="Shilpi Founder Dashboard & Enterprise Operations Console" />
      </Head>

      <div className="min-h-screen bg-[#faf8f9] text-[#121214] flex font-sans">
        {/* Desktop Sticky Sidebar */}
        <div className="hidden lg:block">
          <AdminSidebar
            activeSection={activeSection}
            onSelectSection={(id) => setActiveSection(id)}
            accessLevel={adminUser.accessLevel}
            permissions={adminUser.permissions}
          />
        </div>

        {/* Mobile Flyout Sidebar Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 w-64 max-w-[85vw] bg-[#a30e42] h-full shadow-2xl flex flex-col animate-in slide-in-from-left duration-200">
              <div className="p-4 border-b border-white/15 flex items-center justify-between">
                <span className="text-xs font-bold text-white">Navigation Menu</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-lg text-pink-100 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <AdminSidebar
                  activeSection={activeSection}
                  onSelectSection={(id) => {
                    setActiveSection(id);
                    setMobileMenuOpen(false);
                  }}
                  accessLevel={adminUser.accessLevel}
                  permissions={adminUser.permissions}
                />
              </div>
            </div>
          </div>
        )}

        {/* Main Content Stage */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar Navigation */}
          <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-md border-b border-black/[0.16] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden w-9 h-9 rounded-xl border border-black/[0.18] bg-white flex items-center justify-center text-[#121214] hover:border-[#e8276b] transition-colors"
                aria-label="Open Admin Menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 min-w-0 text-xs">
                <span className="text-[#71717a] hidden sm:inline">Workspace</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#71717a] hidden sm:inline" />
                <span className="font-bold text-[#121214] truncate">{activeLabel}</span>
              </div>
            </div>

            {/* Profile Avatar & Sign Out */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden sm:flex flex-col items-end leading-tight">
                <span className="text-xs font-bold text-[#121214]">
                  {adminUser.name || adminUser.role}
                </span>
                <span className="text-[11px] font-medium text-[#52525b]">
                  {adminUser.email}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="h-8 px-2.5 rounded-xl border border-black/[0.18] bg-white hover:bg-[#ffeef4] hover:border-[#e8276b]/50 text-xs font-bold text-[#121214] hover:text-[#e8276b] flex items-center gap-1.5 transition-all active:scale-[0.98]"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Sign Out</span>
              </button>
              <div className="w-8 h-8 rounded-xl bg-[#e8276b] text-white flex items-center justify-center text-xs font-bold border border-[#b80f4b]">
                {(adminUser.name || adminUser.email || 'S').charAt(0).toUpperCase()}
              </div>
            </div>
          </header>

          {/* Body Content Area */}
          <main ref={mainStageRef} className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 flex-1">
            {activeSection === 'founder-dashboard' ? (
              <FounderDashboardView
                currentUser={adminUser}
                onViewStudio={(shopId) => {
                  setSelectedOverviewShopId(shopId);
                  setActiveSection('overview');
                }}
              />
            ) : activeSection === 'product-analytics' ? (
              <ProductAnalyticsView />
            ) : activeSection === 'daily-user-matrix' ? (
              <DailyUserMetricsView />
            ) : activeSection === 'daily-order-matrix' ? (
              <DailyOrderMetricsView />
            ) : activeSection === 'revenue-trend' ? (
              <RevenueTrendView />
            ) : activeSection === 'spent-on-ads' ? (
              <SpendOnAdsView />
            ) : activeSection === 'overview' ? (
              <OverviewView
                currentUser={adminUser}
                initialShopId={selectedOverviewShopId}
                onClearInitialShop={() => setSelectedOverviewShopId(null)}
              />
            ) : activeSection === 'customer-tagging' ? (
              <CustomerTrackingView currentUser={adminUser} />
            ) : activeSection === 'incomplete-signups' ? (
              <IncompleteSignupsView />
            ) : activeSection === 'deleted-users' ? (
              <DeletedUsersView />
            ) : activeSection === 'touch-heat-map' ? (
              <TouchHeatmapView />
            ) : activeSection === 'app-bugs' ? (
              <AppBugsView />
            ) : activeSection === 'shop-analytics' || activeSection === 'shop-directory' || activeSection === 'subscription-quarters' ? (
              <SubscriptionQuartersView
                mode={activeSection}
                onViewShop={(shopId) => {
                  setSelectedOverviewShopId(shopId);
                  setActiveSection('overview');
                }}
              />
            ) : activeSection === 'activity-logs' ? (
              <ActivityLogsView />
            ) : activeSection === 'user-details' ? (
              <UserDetailsView />
            ) : activeSection === 'payment-history' ? (
              <PaymentHistoryView />
            ) : activeSection === 'shop-help-analytics' ? (
              <ShopHealthAnalyticsView />
            ) : activeSection === 'broadcasts' ? (
              <InAppPopupsView />
            ) : activeSection === 'push-notification' ? (
              <PushBroadcastView defaultFilter="all" />
            ) : activeSection === 'scheduled-pushes' ? (
              <PushBroadcastView defaultFilter="scheduled" />
            ) : activeSection === 'support' ? (
              <SupportDeskView />
            ) : (
              <PlaceholderView sectionId={activeSection} />
            )}
          </main>
        </div>
      </div>
    </>
  );
}
