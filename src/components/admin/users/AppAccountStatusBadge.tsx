"use client";

import React from 'react';

const STATUS_STYLES: Record<string, { label: string; dotClass: string }> = {
  active: { label: 'Active', dotClass: 'bg-emerald-500' },
  inactive: { label: 'Inactive', dotClass: 'bg-gray-400' },
  suspended: { label: 'Suspended', dotClass: 'bg-amber-500' },
  banned: { label: 'Banned', dotClass: 'bg-rose-500' },
  pending_deletion: { label: 'Pending Deletion', dotClass: 'bg-purple-500' },
};

const ROLE_LABELS: Record<string, string> = {
  customer: 'Customer',
  owner: 'Owner',
  business_admin: 'Business Admin',
};

export function AppAccountStatusBadge({ status }: { status?: string }) {
  const key = (status || '').toLowerCase();
  const cfg = STATUS_STYLES[key] || {
    label: status || '-',
    dotClass: 'bg-gray-400',
  };

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
      <span className={`w-2 h-2 rounded-full shrink-0 ${cfg.dotClass}`} />
      {cfg.label}
    </span>
  );
}

export function AppAccountRoleBadge({ role }: { role?: string }) {
  const key = (role || '').toLowerCase();
  const label = ROLE_LABELS[key] || role || '-';

  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-gray-100 text-gray-700">
      {label}
    </span>
  );
}
