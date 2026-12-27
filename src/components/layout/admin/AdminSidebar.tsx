"use client";

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { formatSidebarBadgeCount, useSidebarCounts } from '@/hooks/useSidebarCounts';
import {
  LayoutGrid,
  MessageSquare,
  ClipboardList,
  Users,
  Store,
  Ban,
  Mail,
  Clock,
  UserCircle,
} from 'lucide-react';

const ITEMS = [
  { href: '/admin/staff', label: 'Dashboard', exact: true, icon: <LayoutGrid className="h-5 w-5" /> },
  {
    href: '/admin/staff/inbox',
    label: 'Inbox',
    badgeKey: 'inboxCount' as const,
    icon: <MessageSquare className="h-5 w-5" />,
  },
  {
    href: '/admin/staff/report',
    label: 'Report',
    badgeKey: 'reportCount' as const,
    icon: <ClipboardList className="h-5 w-5" />,
  },
  {
    href: '/admin/staff/users',
    label: 'Users',
    icon: <Users className="h-5 w-5" />,
  },
  {
    href: '/admin/staff/merchants',
    label: 'Merchants',
    icon: <Store className="h-5 w-5" />,
  },
  {
    href: '/admin/staff/contact',
    label: 'Website Messages',
    icon: <Mail className="h-5 w-5" />,
  },
  {
    href: '/admin/staff/banned',
    label: 'Banned',
    icon: <Ban className="h-5 w-5" />,
  },
  {
    href: '/work-hours?from=admin-staff',
    label: 'Work Hours',
    icon: <Clock className="h-5 w-5" />,
  },
  {
    href: '/profile?from=admin-staff',
    label: 'Profile',
    icon: <UserCircle className="h-5 w-5" />,
  },
];

export default function AdminSidebar() {
  const pathname = usePathname() ?? '';
  const counts = useSidebarCounts();

  const isActive = (href: string, exact?: boolean) => {
    const baseHref = href.split('?')[0];
    return exact
      ? pathname === baseHref
      : pathname === baseHref || pathname.startsWith(`${baseHref}/`);
  };

  return (
    <aside className="fixed inset-x-0 bottom-0 z-40 flex h-16 w-full shrink-0 select-none items-center border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-screen md:w-16 md:flex-col md:border-r md:border-t-0 md:py-4 md:pb-4">
      <Link href="/admin/staff" className="hidden md:flex md:mb-8">
        <Image
          src="/assets/logo/toentoen-logo.png"
          alt="ToenToen Logo"
          width={40}
          height={40}
          className="h-10 w-10 rounded-xl object-contain shadow-xs hover:opacity-90 transition-opacity"
        />
      </Link>
      <nav className="flex w-full flex-row items-center justify-around text-gray-400 md:w-auto md:flex-col md:justify-start md:gap-6">
        {ITEMS.map((item) => {
          const active = isActive(item.href, item.exact);
          const badgeText = item.badgeKey ? formatSidebarBadgeCount(counts[item.badgeKey]) : null;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={badgeText ? `${item.label} (${badgeText})` : item.label}
              aria-current={active ? 'page' : undefined}
              className={`group relative flex flex-col items-center gap-0.5 rounded-lg p-2 transition-colors ${
                active
                  ? 'bg-teal-50 text-[#007A74] ring-1 ring-teal-200/70'
                  : 'hover:bg-teal-50/40 hover:text-[#007A74]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                {item.icon}
                {badgeText && (
                  <span className="absolute -top-2 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white shadow-xs">
                    {badgeText}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-medium leading-none md:hidden">{item.label}</span>
              <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
                {badgeText ? `${item.label} (${badgeText})` : item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
