"use client";

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Clock, Coffee } from 'lucide-react';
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

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      {/* Live Work Timer Chip -> navigates to /work-hours preserving origin context */}
      <button
        type="button"
        onClick={() => {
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
        }}
        title="Buka halaman Jam Kerja & Pengajuan Jadwal"
        className="h-9 px-2.5 sm:px-3 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100/70 text-teal-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
      >
        <Clock className="w-3.5 h-3.5 text-[#00A896] shrink-0" />
        <span className="font-mono font-bold tabular-nums">{formatDurationHMS(liveWorkSeconds)}</span>
      </button>

      {/* Istirahat / End Break Button */}
      {isOnBreak ? (
        <button
          type="button"
          disabled={busy}
          onClick={handleEndBreak}
          className="h-9 px-2.5 sm:px-3 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Coffee className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">End Break</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={busy || !canBreak}
          onClick={handleStartBreak}
          title={
            canBreak
              ? `Mulai istirahat (sisa kuota ${Math.ceil(liveRemainingBreakSeconds / 60)} menit)`
              : `Kuota istirahat harian (${status.policy.dailyBreakMinutes} menit) sudah habis`
          }
          className="h-9 px-2.5 sm:px-3 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 disabled:opacity-45 disabled:cursor-not-allowed text-amber-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Coffee className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Istirahat</span>
        </button>
      )}
    </div>
  );
};
