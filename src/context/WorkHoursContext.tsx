"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { workHoursService, type WorkHoursStatus } from '@/services/workHoursService';

interface WorkHoursContextType {
  status: WorkHoursStatus | null;
  loading: boolean;
  busy: boolean;
  liveWorkSeconds: number;
  liveBreakSeconds: number;
  liveIdleGapSeconds: number;
  liveRemainingWorkSeconds: number;
  liveOverBreakSeconds: number;
  liveRemainingBreakSeconds: number;
  earlyLogoutModalOpen: boolean;
  setEarlyLogoutModalOpen: (open: boolean) => void;
  autoLoggingOut: boolean;
  refreshStatus: () => Promise<void>;
  handleStartBreak: () => Promise<void>;
  handleEndBreak: () => Promise<void>;
  guardLogout: (proceedLogout: () => Promise<void>) => Promise<void>;
}

const WorkHoursContext = createContext<WorkHoursContextType>({
  status: null,
  loading: false,
  busy: false,
  liveWorkSeconds: 0,
  liveBreakSeconds: 0,
  liveIdleGapSeconds: 0,
  liveRemainingWorkSeconds: 28800,
  liveOverBreakSeconds: 0,
  liveRemainingBreakSeconds: 3600,
  earlyLogoutModalOpen: false,
  setEarlyLogoutModalOpen: () => {},
  autoLoggingOut: false,
  refreshStatus: async () => {},
  handleStartBreak: async () => {},
  handleEndBreak: async () => {},
  guardLogout: async (fn) => fn(),
});

export function formatDurationHMS(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function computeAutoEndTime(
  startTime: string,
  totalMinutes = 540
): { endTime: string; cappedAtMidnight: boolean } {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
    return { endTime: '18:00', cappedAtMidnight: false };
  }
  const [hStr, mStr] = startTime.split(':');
  const startTotalMin = Number(hStr) * 60 + Number(mStr);
  const rawEndMin = startTotalMin + Math.max(0, totalMinutes);
  const maxDayMin = 23 * 60 + 59;
  const cappedAtMidnight = rawEndMin > maxDayMin;
  const clamped = Math.min(rawEndMin, maxDayMin);
  const eh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const em = String(clamped % 60).padStart(2, '0');
  return { endTime: `${eh}:${em}`, cappedAtMidnight };
}

export const WorkHoursProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const [status, setStatus] = useState<WorkHoursStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tickDelta, setTickDelta] = useState(0);
  const [earlyLogoutModalOpen, setEarlyLogoutModalOpen] = useState(false);
  const [autoLoggingOut, setAutoLoggingOut] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (!user?.id) {
      setStatus(null);
      return;
    }
    try {
      setLoading(true);
      const data = await workHoursService.getMyStatus();
      setStatus(data);
      setTickDelta(0);
      if (data?.shouldAutoLogout) {
        setAutoLoggingOut(true);
        setEarlyLogoutModalOpen(false);
        setTimeout(async () => {
          try {
            await logout();
          } finally {
            window.location.href = '/login';
          }
        }, 1200);
      }
    } catch {
      // Suppress transient errors so dashboard stays usable
    } finally {
      setLoading(false);
    }
  }, [user?.id, logout]);

  useEffect(() => {
    if (!user?.id) {
      setStatus(null);
      setAutoLoggingOut(false);
      return;
    }
    refreshStatus();
    const intervalMs = status?.earlyLogoutRequest?.status === 'PENDING' ? 10_000 : 30_000;
    const poll = setInterval(refreshStatus, intervalMs);
    return () => clearInterval(poll);
  }, [user?.id, refreshStatus, status?.earlyLogoutRequest?.status]);

  // 1-second local ticker for smooth live timer
  useEffect(() => {
    if (!status?.activeSession) return;
    const startMs = status.timerStartsAt ? new Date(status.timerStartsAt).getTime() : null;
    const endMs = status.timerEndsAt ? new Date(status.timerEndsAt).getTime() : null;
    const timer = setInterval(() => {
      const nowMs = Date.now();
      if (status.activeBreak) {
        setTickDelta((d) => d + 1);
        return;
      }
      if (startMs !== null && nowMs < startMs) return;
      if (endMs !== null && nowMs >= endMs) return;
      setTickDelta((d) => d + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [status?.activeSession?.id, status?.activeBreak?.id, status?.timerStartsAt, status?.timerEndsAt]);

  const isOnBreak = Boolean(status?.activeBreak);
  const isWorking = Boolean(status?.activeSession) && !isOnBreak;

  const liveWorkSeconds = (status?.todayNetWorkSeconds ?? 0) + (isWorking ? tickDelta : 0);
  const liveBreakSeconds = (status?.todayBreakSeconds ?? 0) + (isOnBreak ? tickDelta : 0);
  const liveIdleGapSeconds = status?.todayIdleGapSeconds ?? 0;
  const effectiveTargetSec = status?.effectiveDailyTargetSeconds ?? status?.dailyTargetSeconds ?? 28800;
  const liveRemainingWorkSeconds = Math.max(0, effectiveTargetSec - liveWorkSeconds);
  const maxBreakSec = (status?.policy?.dailyBreakMinutes ?? 60) * 60;
  const liveOverBreakSeconds = Math.max(0, liveBreakSeconds - maxBreakSec);
  const liveRemainingBreakSeconds = Math.max(0, maxBreakSec - liveBreakSeconds);

  const handleStartBreak = useCallback(async () => {
    setBusy(true);
    try {
      const res = await workHoursService.startBreak();
      setStatus(res.status);
      setTickDelta(0);
    } catch (err: any) {
      alert(err?.message || 'Failed to start break.');
    } finally {
      setBusy(false);
    }
  }, []);

  const handleEndBreak = useCallback(async () => {
    setBusy(true);
    try {
      const res = await workHoursService.endBreak();
      setStatus(res.status);
      setTickDelta(0);
    } catch (err: any) {
      alert(err?.message || 'Failed to end break.');
    } finally {
      setBusy(false);
    }
  }, []);

  const guardLogout = useCallback(
    async (proceedLogout: () => Promise<void>) => {
      const canLogout =
        status?.canLogoutDirectly ??
        !(
          status?.isEarlyForLogout &&
          status?.activeSession &&
          status?.earlyLogoutRequest?.status !== 'APPROVED'
        );
      if (status && !canLogout && status.activeSession) {
        setEarlyLogoutModalOpen(true);
        return;
      }
      await proceedLogout();
    },
    [status]
  );

  return (
    <WorkHoursContext.Provider
      value={{
        status,
        loading,
        busy,
        liveWorkSeconds,
        liveBreakSeconds,
        liveIdleGapSeconds,
        liveRemainingWorkSeconds,
        liveOverBreakSeconds,
        liveRemainingBreakSeconds,
        earlyLogoutModalOpen,
        setEarlyLogoutModalOpen,
        autoLoggingOut,
        refreshStatus,
        handleStartBreak,
        handleEndBreak,
        guardLogout,
      }}
    >
      {children}
    </WorkHoursContext.Provider>
  );
};

export const useWorkHours = () => useContext(WorkHoursContext);
