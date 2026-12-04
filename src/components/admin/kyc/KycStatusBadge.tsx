import React from 'react';

export default function KycStatusBadge({ status }: { status?: unknown }) {
  const s = String(status ?? '-').toLowerCase();
  const dotClass =
    s === 'verified' || s === 'approved'
      ? 'bg-emerald-500'
      : s === 'rejected'
        ? 'bg-rose-500'
        : s === 'pending'
          ? 'bg-amber-500'
          : 'bg-gray-400';

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700 capitalize">
      <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
      {s}
    </span>
  );
}
