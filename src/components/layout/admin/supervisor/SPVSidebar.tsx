"use client";

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { usePermission } from '@/hooks/usePermission';
import { formatSidebarBadgeCount, useSidebarCounts } from '@/hooks/useSidebarCounts';
import {
  LayoutGrid,
  MessageSquare,
  ClipboardList,
  ShieldCheck,
  Users,
  Store,
  Trash2,
  Mail,
} from 'lucide-react';

const ITEMS = [
  {
    href: '/admin/supervisor',
    label: 'Dashboard',
    exact: true,
    icon: LayoutGrid,
  },
  {
    href: '/admin/supervisor/inbox',
    label: 'Inbox',
    badgeKey: 'inboxCount' as const,
    icon: MessageSquare,
  },
  {
    href: '/admin/supervisor/report',
    label: 'Report',
    badgeKey: 'reportCount' as const,
    icon: ClipboardList,
    requiredPermission: 'reports:cs_evaluations',
  },
  {
    href: '/admin/supervisor/kyc',
    label: 'KYC',
    icon: ShieldCheck,
    requiredPermission: 'kyc:view_all',
  },
  {
    href: '/admin/supervisor/users',
    label: 'Users',
    icon: Users,
  },
  {
    href: '/admin/supervisor/merchants',
    label: 'Merchants',
    icon: Store,
  },
  {
    href: '/admin/supervisor/contact',
    label: 'Pesan Website',
    icon: Mail,
  },
  {
    href: '/admin/supervisor/trash',
    label: 'Trash (30 Hari)',
    icon: Trash2,
  },
];

export default function AdminSidebar() {
  const pathname = usePathname() ?? '';
  const { hasPermission, isCLevel } = usePermission();
  const counts = useSidebarCounts();

  const visibleItems = ITEMS.filter(
    (item) => !item.requiredPermission || hasPermission(item.requiredPermission)
  );

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <aside className="fixed inset-x-0 bottom-0 z-40 flex h-16 w-full shrink-0 select-none items-center border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-screen md:w-16 md:flex-col md:border-r md:border-t-0 md:py-4 md:pb-4">
      <Link href="/admin/supervisor" className="hidden md:flex md:mb-8">
        <Image
          src="/assets/logo/toentoen-logo.png"
          alt="ToenToen Logo"
          width={40}
          height={40}
          className="h-10 w-10 rounded-xl object-contain shadow-xs hover:opacity-90 transition-opacity"
        />
      </Link>
      <nav className="flex w-full flex-row items-center justify-around text-gray-400 md:w-auto md:flex-col md:justify-start md:gap-6">
        {/* Tombol kembali ke CMO Hub jika akun adalah CMO / C_LEVEL */}
        {isCLevel() && (
          <Link
            href="/cmo"
            title="Kembali ke CMO Hub"
            className="flex flex-col items-center gap-0.5 rounded-lg p-2 text-teal-600 hover:bg-teal-50 transition-colors"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 17l-5-5m0 0l5-5m-5 5h12" />
            </svg>
            <span className="text-[9px] font-bold">CMO</span>
          </Link>
        )}
        {visibleItems.map((item) => {
          const active = isActive(item.href, item.exact);
          const Icon = item.icon;
          const badgeText = item.badgeKey ? formatSidebarBadgeCount(counts[item.badgeKey]) : null;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={badgeText ? `${item.label} (${badgeText})` : item.label}
              aria-label={badgeText ? `${item.label} (${badgeText})` : item.label}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-lg p-2 transition-colors ${
                active
                  ? 'bg-teal-50 text-[#007A74] ring-1 ring-teal-200/70'
                  : 'hover:bg-teal-50/40 hover:text-[#007A74]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon className="h-5 w-5" />
                {badgeText && (
                  <span className="absolute -top-2 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white shadow-xs">
                    {badgeText}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-medium leading-none md:hidden">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
