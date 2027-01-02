"use client";

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Pause, Play } from 'lucide-react';
import { useWorkHours, formatDurationHMS } from '@/context/WorkHoursContext';

export const WorkHoursTopBarWidget: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname() || '';
  const {
    status,
    busy,
    liveWorkSeconds,
    liveRemainingBreakSeconds,
    handleStartBreak,
    handleEndBreak,
  } = useWorkHours();

  if (!status || !status.canAccessWorkspace) return null;

  const isOnBreak = Boolean(status.activeBreak);
  const canBreak = status.canStartBreak && liveRemainingBreakSeconds > 0;
  const isRunning = !isOnBreak && liveWorkSeconds > 0;

  const handleOpenWorkHours = () => {
    const from =
      pathname.startsWith('/coo') || pathname.startsWith('/cmo')
        ? 'coo'
        : pathname.startsWith('/ceo')
          ? 'ceo'
          : pathname.startsWith('/sales')
            ? 'sales'
            : pathname.startsWith('/social-media')
              ? 'social-media'
              : pathname.startsWith('/admin/supervisor')
                ? 'admin-spv'
                : pathname.startsWith('/admin/staff')
                  ? 'admin-staff'
                  : '';
    router.push(from ? `/work-hours?from=${from}` : '/work-hours');
  };

  return (
    <div
      className={`inline-flex items-center h-9 rounded-full border p-1 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-colors ${
        isOnBreak
          ? 'bg-amber-50/60 border-amber-200/90'
          : 'bg-white border-slate-200/90'
      }`}
    >
      {/* Live Work Timer Segment */}
      <button
        type="button"
        onClick={handleOpenWorkHours}
        title="Open Work Hours & Schedule"
        className="h-7 pl-2.5 pr-2.5 rounded-full hover:bg-slate-100/80 inline-flex items-center gap-2 transition-colors cursor-pointer"
      >
        <span className="relative flex h-2 w-2 shrink-0">
          {isRunning && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00A896] opacity-60" />
          )}
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              isOnBreak
                ? 'bg-amber-500'
                : isRunning
                  ? 'bg-[#00A896]'
                  : 'bg-slate-300'
            }`}
          />
        </span>
        <span className="text-[12.5px] font-mono font-semibold tracking-tight tabular-nums text-slate-800 inline-block w-[66px] text-center shrink-0">
          {formatDurationHMS(liveWorkSeconds)}
        </span>
      </button>

      {/* Hairline Divider */}
      <span className="w-px h-4 bg-slate-200/90 shrink-0" aria-hidden="true" />

      {/* Break / Resume Segment */}
      {isOnBreak ? (
        <button
          type="button"
          disabled={busy}
          onClick={handleEndBreak}
          className="ml-1 h-7 px-2.5 rounded-full bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Play className="w-3 h-3 fill-current shrink-0" />
          <span className="hidden sm:inline">Resume</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={busy || !canBreak}
          onClick={handleStartBreak}
          title={
            canBreak
              ? `Take a break (${Math.ceil(liveRemainingBreakSeconds / 60)} min remaining)`
              : `Daily break quota (${status.policy.dailyBreakMinutes} min) exhausted`
          }
          className="ml-1 h-7 px-2.5 rounded-full text-slate-600 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-40 disabled:cursor-not-allowed text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Pause className="w-3 h-3 fill-current shrink-0" />
          <span className="hidden sm:inline">Break</span>
        </button>
      )}
    </div>
  );
};
