"use client";

import React from 'react';
import Link from 'next/link';
import { usePermission } from '@/hooks/usePermission';
import { ExternalLink } from 'lucide-react';

export type CmoRoleTab = 'cmo' | 'admin' | 'sales' | 'social-media';

interface CmoRoleSwitcherProps {
  active: CmoRoleTab;
}

const ROLE_LINKS: { id: CmoRoleTab; label: string; href: string; title: string }[] = [
  { id: 'cmo', label: 'CMO Hub', href: '/cmo', title: 'Kembali ke CMO Hub' },
  { id: 'admin', label: 'Admin & CS', href: '/admin/supervisor', title: 'Buka Dashboard Operasional Admin & CS' },
  { id: 'sales', label: 'Sales', href: '/sales/supervisor', title: 'Buka Dashboard Monitoring Tim Sales' },
  { id: 'social-media', label: 'Social Media', href: '/social-media', title: 'Buka Dashboard Tim Social Media' },
];

export const CmoRoleSwitcher: React.FC<CmoRoleSwitcherProps> = ({ active }) => {
  const { isCLevel } = usePermission();

  if (!isCLevel()) return null;

  return (
    <div className="hidden md:flex items-center gap-1 bg-gray-100/90 p-1 rounded-xl border border-gray-200 text-xs font-semibold">
      {ROLE_LINKS.map((item) => {
        const isCurrent = item.id === active;
        if (isCurrent) {
          return (
            <span
              key={item.id}
              className="px-3 py-1 bg-white text-teal-800 rounded-lg shadow-2xs font-bold flex items-center gap-1.5"
            >
              <span className="w-2 h-2 rounded-full bg-teal-500" />
              <span>{item.label}</span>
            </span>
          );
        }

        return (
          <Link
            key={item.id}
            href={item.href}
            title={item.title}
            className="px-3 py-1 text-gray-600 hover:text-teal-700 hover:bg-white rounded-lg transition-all flex items-center gap-1 cursor-pointer"
          >
            <span>{item.label}</span>
            <ExternalLink className="w-3 h-3 opacity-55" />
          </Link>
        );
      })}
    </div>
  );
};
