"use client";

import React, { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, Clock, Laptop, LogOut, Network, UserCircle } from 'lucide-react';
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
  rightSlot,
}) => {
  const router = useRouter();
  const pathname = usePathname() || '';
  const { user } = useAuth();
  const { guardLogout } = useWorkHours();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const profileContextByTab: Record<CmoRoleTab, string> = {
    admin: 'admin-spv',
    sales: 'sales',
    'social-media': 'social-media',
    ceo: 'ceo',
    cmo: 'cmo',
  };

  const resolveWorkHoursFrom = (): string => {
    if (pathname.startsWith('/coo') || pathname.startsWith('/cmo')) return 'coo';
    if (pathname.startsWith('/ceo')) return 'ceo';
    if (pathname.startsWith('/sales')) return 'sales';
    if (pathname.startsWith('/social-media')) return 'social-media';
    if (pathname.startsWith('/admin/supervisor')) return 'admin-spv';
    if (pathname.startsWith('/admin/staff')) return 'admin-staff';
    if (activeTab === 'cmo') return 'coo';
    if (activeTab === 'admin') {
      const r = String(user?.role || '').toUpperCase();
      return r === 'ADMIN' || r === 'STAFF_ADMIN' ? 'admin-staff' : 'admin-spv';
    }
    return activeTab;
  };

  const handleGoProfile = () => {
    setMenuOpen(false);
    if (onProfileClick) {
      onProfileClick();
    } else {
      router.push(`/profile?from=${profileContextByTab[activeTab] || 'cmo'}`);
    }
  };

  const handleGoWorkHours = () => {
    setMenuOpen(false);
    const from = resolveWorkHoursFrom();
    router.push(from ? `/work-hours?from=${from}` : '/work-hours');
  };

  const handleLogoutClick = () => {
    setMenuOpen(false);
    guardLogout(async () => {
      await onLogout();
    });
  };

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
    MARKETING_SPV: 'Supervisor Marketing',
    MARKETING: 'Staff Marketing',
    CONTENT_CREATOR: 'Staff Marketing',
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
    <header className="bg-white border border-gray-200/90 px-4 sm:px-5 py-2.5 min-h-[64px] flex flex-wrap xl:flex-nowrap justify-between items-center gap-2.5 m-3 sm:m-4 rounded-xl shadow-2xs select-none">
      {/* Left: CMO Cross-Role Switcher (only shown for C_LEVEL / CMO / CEO) */}
      <div className="hidden md:flex items-center shrink-0">
        <CmoRoleSwitcher active={activeTab} />
      </div>

      {/* Right: Optional Slot + Work Hours Widget + Notification Bell + Profile Dropdown */}
      <div className="flex items-center gap-2 shrink-0 ml-auto flex-wrap sm:flex-nowrap">
        {rightSlot}
        <WorkHoursTopBarWidget />
        <NotificationBell />

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className={`flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-xl border transition-all cursor-pointer ${
              menuOpen
                ? 'border-[#00A896] bg-teal-50/40 ring-2 ring-[#00A896]/15'
                : 'border-transparent hover:border-gray-200 hover:bg-gray-50'
            }`}
          >
            <div className="w-9 h-9 shrink-0 rounded-full bg-teal-50 overflow-hidden border border-teal-200/80">
              <img
                src={cleanAvatar}
                alt={displayName}
                onError={(e) => {
                  e.currentTarget.src = STARTER_AVATAR;
                }}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="hidden sm:block text-left min-w-0 max-w-[145px] 2xl:max-w-[190px]">
              <div className="text-xs font-bold text-gray-900 leading-tight truncate">
                {displayName}
              </div>
              <div className="text-[11px] text-[#007A74] font-medium leading-tight mt-0.5 truncate">
                {displayRole}
              </div>
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform duration-150 ${
                menuOpen ? 'rotate-180 text-[#00A896]' : ''
              }`}
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-gray-200/90 shadow-xl py-1.5 z-50 animate-in fade-in duration-100"
            >
              <div className="px-3.5 py-2.5 border-b border-gray-100">
                <p className="text-xs font-bold text-gray-900 truncate">{displayName}</p>
                <p className="text-[11px] text-[#007A74] font-medium truncate">{displayRole}</p>
              </div>

              <div className="py-1">
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleGoProfile}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-teal-50 hover:text-[#007A74] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <UserCircle className="w-4 h-4 text-gray-400" />
                  <span>My Profile</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleGoWorkHours}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-teal-50 hover:text-[#007A74] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Clock className="w-4 h-4 text-gray-400" />
                  <span>Work Hours &amp; Attendance</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    const from = resolveWorkHoursFrom();
                    router.push(from ? `/devices?from=${from}` : '/devices');
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-teal-50 hover:text-[#007A74] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Laptop className="w-4 h-4 text-gray-400" />
                  <span>Device Management</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    const from = resolveWorkHoursFrom();
                    router.push(from ? `/org-chart?from=${from}` : '/org-chart');
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-teal-50 hover:text-[#007A74] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Network className="w-4 h-4 text-gray-400" />
                  <span>Organization Chart</span>
                </button>
              </div>

              <div className="border-t border-gray-100 pt-1 mt-0.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogoutClick}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
