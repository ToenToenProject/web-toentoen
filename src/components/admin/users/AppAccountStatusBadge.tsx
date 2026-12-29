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

export function AppAccountWarningBadge({
  suspendPoints,
  status,
}: {
  suspendPoints?: number;
  status?: string;
}) {
  const points = Number(suspendPoints || 0);
  const isBanned = (status || '').toLowerCase() === 'banned' || points >= 4;

  if (isBanned) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300 shrink-0"
        title="Account permanently banned"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0" />
        Banned
      </span>
    );
  }

  if (points <= 0) return null;

  if (points === 1) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0"
        title="Suspended 1 time (Warning Level 1)"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
        Suspend 1
      </span>
    );
  }

  if (points === 2) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-200 shrink-0"
        title="Suspended 2 times (Warning Level 2)"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
        Suspend 2
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200 shrink-0"
      title="Suspended 3 times (Final Warning before Ban)"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
      Suspend 3
    </span>
  );
}
