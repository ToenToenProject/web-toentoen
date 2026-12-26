"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useWorkHours } from '@/context/WorkHoursContext';
import { CmoRoleSwitcher, type CmoRoleTab } from '@/components/cmo/CmoRoleSwitcher';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { WorkHoursTopBarWidget } from '@/components/work-hours/WorkHoursTopBarWidget';

const STARTER_AVATAR = '/assets/avatars/starter-photo-profile.jpg';

interface OperationalTopBarProps {
  name: string;
  role: string;
  avatarUrl?: string | null;
  activeTab: CmoRoleTab;
  onLogout: () => void;
  onProfileClick?: () => void;
  profileTitle?: string;
  rightSlot?: React.ReactNode;
}

export const OperationalTopBar: React.FC<OperationalTopBarProps> = ({
  name,
  role,
  avatarUrl,
  activeTab,
  onLogout,
  onProfileClick,
  profileTitle,
  rightSlot,
}) => {
  const router = useRouter();
  const { user } = useAuth();
  const { guardLogout } = useWorkHours();
  const profileContextByTab: Record<CmoRoleTab, string> = {
    admin: 'admin-spv',
    sales: 'sales',
    'social-media': 'social-media',
    ceo: 'ceo',
    cmo: 'cmo',
  };
  const handleProfileClick =
    onProfileClick ||
    (() => router.push(`/profile?from=${profileContextByTab[activeTab] || 'cmo'}`));
  const resolvedProfileTitle = profileTitle || 'Manage My Profile';
  const displayName = user?.name || name;
  const rawRole =
    user?.jobTitle ||
    user?.roleLabel ||
    user?.role ||
    role;

  const ROLE_FALLBACK_MAP: Record<string, string> = {
    C_LEVEL: 'C-Level',
    CEO: 'Chief Executive Officer',
    COO: 'Chief Operating Officer',
    CMO: 'Chief Marketing Officer',
    ADMIN_SPV: 'Admin Supervisor',
    SUPERVISOR_ADMIN: 'Supervisor Admin',
    ADMIN: 'Staff Admin',
    STAFF_ADMIN: 'Staff Admin',
    SALES_MARKETING_SPV: 'Sales Supervisor',
    SALES_SPV: 'Sales Supervisor',
    SALES: 'Sales Staff',
    CONTENT_CREATOR: 'Social Media Specialist',
    BUSINESS_TEAM: 'Business Team',
    IT_TEAM: 'IT Team',
    DESIGN_TEAM: 'Design Team',
    QA_TEAM: 'QA Team',
  };
  const displayRole = ROLE_FALLBACK_MAP[String(rawRole).toUpperCase()] || rawRole;

  const cleanAvatar =
    avatarUrl && !avatarUrl.includes('unsplash.com') && !avatarUrl.includes('pravatar.cc')
      ? avatarUrl
      : STARTER_AVATAR;

  return (
    <header className="bg-white border border-gray-200/90 px-4 sm:px-6 py-2.5 min-h-[64px] flex justify-between items-center md:grid md:grid-cols-[1fr_auto_1fr] gap-3 m-3 sm:m-4 rounded-xl shadow-2xs select-none">
      {/* Left: User Profile */}
      <div
        onClick={handleProfileClick}
        title={resolvedProfileTitle}
        className="flex items-center gap-3 min-w-0 cursor-pointer group md:justify-self-start"
      >
        <div className="w-10 h-10 shrink-0 rounded-full bg-teal-50 overflow-hidden border border-teal-200/80">
          <img
            src={cleanAvatar}
            alt={displayName}
            onError={(e) => {
              e.currentTarget.src = STARTER_AVATAR;
            }}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
          />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-gray-900 leading-none truncate group-hover:text-teal-700 transition-colors">
            {displayName}
          </h2>
          <span className="text-xs text-[#007A74] font-medium block mt-1 truncate">
            {displayRole}
          </span>
        </div>
      </div>

      {/* Center: CMO Cross-Role Switcher (only shown for C_LEVEL / CMO) */}
      <div className="hidden md:flex md:justify-self-center">
        <CmoRoleSwitcher active={activeTab} />
      </div>

      {/* Right: Optional Slot + Work Hours Widget + Notification Bell + Log Out */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0 md:justify-self-end">
        {rightSlot}
        <WorkHoursTopBarWidget />
        <NotificationBell />
        <button
          type="button"
          onClick={() => guardLogout(async () => { await onLogout(); })}
          aria-label="Log Out"
          title="Log out of account"
          className="shrink-0 h-9 bg-[#00A896] hover:bg-[#008f80] text-white px-3.5 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer shadow-2xs"
        >
          <span className="hidden sm:inline">Log Out</span>
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
