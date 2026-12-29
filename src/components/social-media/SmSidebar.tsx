"use client";

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { usePermission } from '@/hooks/usePermission';
import {
  LayoutGrid,
  CalendarPlus,
  Images,
  MessageCircle,
  KeyRound,
  ArrowLeft,
  Clock,
  UserCircle,
} from 'lucide-react';

export type SmViewType = 'dashboard' | 'schedule' | 'post' | 'chat' | 'account';

interface SmSidebarProps {
  currentView: SmViewType;
  onNavigate: (view: SmViewType) => void;
}

const NAV_ITEMS: {
  id: SmViewType;
  label: string;
  title: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', title: 'Dashboard', Icon: LayoutGrid },
  { id: 'schedule', label: 'Schedule', title: 'Create & Schedule Post', Icon: CalendarPlus },
  { id: 'post', label: 'Posts', title: 'Posts & Analytics', Icon: Images },
  { id: 'chat', label: 'Chat', title: 'IG & FB Direct Messages', Icon: MessageCircle },
  { id: 'account', label: 'Account', title: 'Account & Credentials', Icon: KeyRound },
];

export const SmSidebar: React.FC<SmSidebarProps> = ({ currentView, onNavigate }) => {
  const pathname = usePathname() ?? '';
  const { isCLevel } = usePermission();
  const isProfile = pathname === '/profile';
  const isWorkHours = pathname === '/work-hours';

  return (
    <aside className="fixed inset-x-0 bottom-0 z-40 flex h-16 w-full shrink-0 select-none items-center border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:z-20 md:h-screen md:w-16 md:flex-col md:gap-6 md:border-r md:border-t-0 md:py-4">
      <div
        onClick={() => onNavigate('dashboard')}
        className="w-10 h-10 hidden md:flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity"
      >
        <Image
          src="/assets/logo/toentoen-logo.png"
          alt="ToenToen Logo"
          width={40}
          height={40}
          className="w-10 h-10 rounded-xl object-contain shadow-xs"
        />
      </div>

      <nav className="flex w-full flex-row items-center justify-around text-gray-400 md:w-auto md:flex-col md:justify-start md:gap-4">
        {NAV_ITEMS.map(({ id, label, title, Icon }) => {
          const active = !isProfile && !isWorkHours && currentView === id;
          return (
            <button
              key={id}
              type="button"
              aria-label={label}
              onClick={() => onNavigate(id)}
              className={`group relative flex flex-col items-center gap-0.5 rounded-lg p-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-teal-50 text-[#007A74] ring-1 ring-teal-200/70'
                  : 'hover:bg-teal-50/40 hover:text-[#007A74]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[10px] font-medium leading-none md:hidden">{label}</span>
              <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
                {title}
              </span>
            </button>
          );
        })}

        <Link
          href="/work-hours?from=social-media"
          aria-label="Work Hours"
          className={`group relative flex flex-col items-center gap-0.5 rounded-lg p-2 transition-colors ${
            pathname === '/work-hours'
              ? 'bg-teal-50 text-[#007A74] ring-1 ring-teal-200/70'
              : 'hover:bg-teal-50/40 hover:text-[#007A74]'
          }`}
        >
          <Clock className="h-5 w-5" />
          <span className="text-[10px] font-medium leading-none md:hidden">Work Hours</span>
          <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
            Work Hours &amp; Attendance
          </span>
        </Link>

        <Link
          href="/profile?from=social-media"
          aria-label="Profile"
          className={`group relative flex flex-col items-center gap-0.5 rounded-lg p-2 transition-colors ${
            isProfile
              ? 'bg-teal-50 text-[#007A74] ring-1 ring-teal-200/70'
              : 'hover:bg-teal-50/40 hover:text-[#007A74]'
          }`}
        >
          <UserCircle className="h-5 w-5" />
          <span className="text-[10px] font-medium leading-none md:hidden">Profile</span>
          <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
            My Profile
          </span>
        </Link>
      </nav>
    </aside>
  );
};
