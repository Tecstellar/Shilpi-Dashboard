import React, { useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  BarChart3,
  Users2,
  ShoppingBag,
  TrendingUp,
  DollarSign,
  Activity,
  Tag,
  UserX,
  Trash2,
  Flame,
  Bug,
  Store,
  FileText,
  UserCheck,
  CreditCard,
  HelpCircle,
  Headphones,
  Radio,
  CalendarClock,
  Bell,
  ShieldCheck,
  ChevronRight,
  ShieldAlert,
  Sparkles,
  Crown,
  ChevronDown,
} from 'lucide-react';

export type AdminSectionId =
  | 'founder-dashboard'
  | 'product-analytics'
  | 'daily-user-matrix'
  | 'daily-order-matrix'
  | 'revenue-trend'
  | 'spent-on-ads'
  | 'overview'
  | 'customer-tagging'
  | 'incomplete-signups'
  | 'deleted-users'
  | 'app-activity'
  | 'touch-heat-map'
  | 'app-bugs'
  | 'shop-analytics'
  | 'shop-directory'
  | 'subscription-quarters'
  | 'activity-logs'
  | 'user-details'
  | 'payment-history'
  | 'shop-help-analytics'
  | 'support'
  | 'broadcasts'
  | 'scheduled-pushes'
  | 'push-notification'
  | 'privacy-policy';

export interface AdminNavItem {
  id: AdminSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeColor?: string;
  children?: AdminNavItem[];
}

export interface NavGroup {
  title: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    title: 'Executive',
    items: [
      { id: 'founder-dashboard', label: 'Founder Dashboard', icon: LayoutDashboard },
      { id: 'product-analytics', label: 'Product Analytics', icon: BarChart3 },
      { id: 'daily-user-matrix', label: 'Daily User Matrix', icon: Users2 },
      { id: 'daily-order-matrix', label: 'Daily Order Matrix', icon: ShoppingBag },
      { id: 'revenue-trend', label: 'Revenue Trend', icon: TrendingUp },
      { id: 'spent-on-ads', label: 'Spent on Ads', icon: DollarSign },
      { id: 'overview', label: 'Overview', icon: Activity },
    ],
  },
  {
    title: 'Audience & Health',
    items: [
      { id: 'customer-tagging', label: 'Customer Tracking', icon: Tag },
      { id: 'incomplete-signups', label: 'Incomplete Signups', icon: UserX, badge: 'Live' },
      { id: 'deleted-users', label: 'Deleted Users', icon: Trash2 },
      {
        id: 'app-activity',
        label: 'App Activity',
        icon: Activity,
        children: [
          { id: 'touch-heat-map', label: 'Touch Heatmap', icon: Flame, badge: 'UX' },
          {
            id: 'app-bugs',
            label: 'App Bugs',
            icon: Bug,
            badge: 'Live',
            badgeColor: 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25',
          },
        ],
      },
      {
        id: 'shop-analytics',
        label: 'Shop Analytics',
        icon: Store,
        children: [
          { id: 'shop-directory', label: 'Shop Directory', icon: Store },
          { id: 'subscription-quarters', label: 'Subscription and Quarters', icon: Crown },
          { id: 'activity-logs', label: 'Activity Logs', icon: FileText },
          { id: 'user-details', label: 'User Details', icon: UserCheck },
          { id: 'payment-history', label: 'Payment History', icon: CreditCard },
          { id: 'shop-help-analytics', label: 'Shop Health Analytics', icon: HelpCircle },
        ],
      },
    ],
  },
  {
    title: 'Engagement',
    items: [
      { id: 'support', label: 'Support Desk', icon: Headphones },
      { id: 'broadcasts', label: 'Broadcasts', icon: Radio },
      { id: 'scheduled-pushes', label: 'Scheduled Pushes', icon: CalendarClock },
      { id: 'push-notification', label: 'Push Notification', icon: Bell },
    ],
  },
];

interface AdminSidebarProps {
  activeSection: AdminSectionId;
  onSelectSection: (id: AdminSectionId) => void;
  collapsed?: boolean;
  accessLevel?: string;
  permissions?: string[];
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeSection,
  onSelectSection,
  accessLevel,
  permissions,
}) => {
  // Collapsible nested menus state (App Activity and Shop Analytics closed by default)
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({
    'app-activity': false,
    'shop-analytics': false,
  });

  const isAllowed = (id: AdminSectionId) => {
    if (!accessLevel || accessLevel === 'Full Access' || !permissions || permissions.length === 0) {
      return true;
    }
    return permissions.includes(id);
  };

  const visibleGroups = ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .map((item) => {
        if (item.children && item.children.length > 0) {
          const allowedChildren = isAllowed(item.id)
            ? item.children
            : item.children.filter((c) => isAllowed(c.id));
          if (allowedChildren.length === 0) return null;
          return { ...item, children: allowedChildren };
        }
        return isAllowed(item.id) ? item : null;
      })
      .filter(Boolean) as AdminNavItem[],
  })).filter((g) => g.items.length > 0);

  const toggleParent = (parentId: string) => {
    setExpandedParents((prev) => ({
      ...prev,
      [parentId]: !prev[parentId],
    }));
  };

  return (
    <aside className="w-60 bg-gradient-to-b from-[#bd144f] via-[#a30e42] to-[#7d0831] text-white border-r border-[#610424] flex flex-col h-screen sticky top-0 select-none z-30 shrink-0 shadow-[inset_-1px_0_0_rgba(255,255,255,0.12)]">
      {/* 1. Brand Logo Header (Blended seamlessly on Pink Sidebar) */}
      <div className="px-4 py-4 border-b border-white/15 flex items-center justify-center">
        <img
          src="/shilpi-logo-on-pink.png"
          alt="SHILPI — Your Beauty Business, Simplified."
          className="w-full max-w-[196px] h-auto object-contain"
        />
      </div>

      {/* 2. Scrollable Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3.5 space-y-4">
        {visibleGroups.map((group) => (
          <div key={group.title} className="space-y-0.5">
            <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-pink-100/70">
              {group.title}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const hasChildren = item.children && item.children.length > 0;
              const isExpanded = !!expandedParents[item.id];
              const isDirectActive = activeSection === item.id;
              const isChildActive = hasChildren && item.children?.some((c) => c.id === activeSection);

              if (hasChildren) {
                return (
                  <div key={item.id} className="space-y-0.5">
                    {/* Parent Button with Side Arrow */}
                    <button
                      type="button"
                      onClick={() => toggleParent(item.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[13px] font-semibold transition-all group ${
                        isDirectActive || isChildActive
                          ? 'bg-white/18 text-white border border-white/25'
                          : 'text-pink-50/90 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-[17px] h-[17px] shrink-0 transition-colors ${
                            isDirectActive || isChildActive
                              ? 'text-white'
                              : 'text-pink-100/80 group-hover:text-white'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 text-pink-100/75 transition-transform duration-200 shrink-0 ${
                          isExpanded ? 'rotate-90 text-white' : ''
                        }`}
                      />
                    </button>

                    {/* Collapsible Children Sub-menu */}
                    {isExpanded && (
                      <div className="pl-5 pr-1 py-0.5 space-y-0.5 border-l border-white/20 ml-4 mt-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                        {item.children?.map((child) => {
                          const ChildIcon = child.icon;
                          const isSubActive = activeSection === child.id;
                          return (
                            <button
                              key={child.id}
                              type="button"
                              onClick={() => onSelectSection(child.id)}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all group ${
                                isSubActive
                                  ? 'bg-white text-[#121214] shadow-sm font-bold'
                                  : 'text-pink-50/85 hover:text-white hover:bg-white/10'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <ChildIcon
                                  className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                                    isSubActive
                                      ? 'text-[#e8276b]'
                                      : 'text-pink-100/75 group-hover:text-white'
                                  }`}
                                />
                                <span className="truncate">{child.label}</span>
                              </div>
                              {child.badge && (
                                <span
                                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                                    isSubActive
                                      ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                                      : 'bg-white/15 text-white border-white/25'
                                  }`}
                                >
                                  {child.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              // Normal single item
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection(item.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-[13px] font-semibold transition-all group ${
                    isDirectActive
                      ? 'bg-white text-[#121214] shadow-sm font-bold'
                      : 'text-pink-50/90 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-[17px] h-[17px] shrink-0 transition-colors ${
                        isDirectActive
                          ? 'text-[#e8276b]'
                          : 'text-pink-100/80 group-hover:text-white'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                        isDirectActive
                          ? 'bg-[#ffeef4] text-[#e8276b] border-[#e8276b]/25'
                          : 'bg-white/15 text-white border-white/25'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* 4. Bottom Footer: Privacy Policy */}
      <div className="p-3 border-t border-white/15 bg-black/15 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => onSelectSection('privacy-policy')}
          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all ${
            activeSection === 'privacy-policy'
              ? 'bg-white text-[#121214] font-bold shadow-sm'
              : 'text-pink-50/90 hover:text-white hover:bg-white/10'
          }`}
        >
          <ShieldCheck
            className={`w-4 h-4 shrink-0 ${
              activeSection === 'privacy-policy' ? 'text-[#e8276b]' : 'text-pink-100'
            }`}
          />
          <span className="font-medium">Privacy Policy</span>
        </button>
        <div className="px-3 text-[10px] text-pink-100/70 flex items-center justify-between">
          <span>Shilpi Console v1.0</span>
          <span>Cloud Encrypted</span>
        </div>
      </div>
    </aside>
  );
};

export default AdminSidebar;
