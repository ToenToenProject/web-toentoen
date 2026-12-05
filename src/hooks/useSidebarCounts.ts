"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { adminService } from '@/services/adminService';
import { getOpsSocket } from '@/lib/socket';

export interface SidebarCounts {
  inboxCount: number;
  reportCount: number;
}

export function formatSidebarBadgeCount(count?: number | null): string | null {
  if (!count || count <= 0) return null;
  return count > 999 ? '999+' : String(count);
}

export function useSidebarCounts(): SidebarCounts {
  const pathname = usePathname();
  const [counts, setCounts] = useState<SidebarCounts>({ inboxCount: 0, reportCount: 0 });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchCounts = useCallback(async () => {
    try {
      const data = await adminService.getSidebarCounts();
      setCounts({
        inboxCount: Number(data?.inboxCount || 0),
        reportCount: Number(data?.reportCount || 0),
      });
    } catch {
      // Keep previous counts on transient network/auth errors
    }
  }, []);

  const scheduleFetch = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      fetchCounts();
    }, 350);
  }, [fetchCounts]);

  useEffect(() => {
    fetchCounts();
  }, [fetchCounts, pathname]);

  useEffect(() => {
    const interval = setInterval(fetchCounts, 45000);
    const socket = getOpsSocket();
    if (!socket.connected) socket.connect();

    socket.on('ticket:new_message', scheduleFetch);
    socket.on('ticket:status_changed', scheduleFetch);
    socket.on('reports:board_updated', scheduleFetch);
    socket.on('reports:updated', scheduleFetch);

    return () => {
      clearInterval(interval);
      if (timerRef.current) clearTimeout(timerRef.current);
      socket.off('ticket:new_message', scheduleFetch);
      socket.off('ticket:status_changed', scheduleFetch);
      socket.off('reports:board_updated', scheduleFetch);
      socket.off('reports:updated', scheduleFetch);
    };
  }, [fetchCounts, scheduleFetch]);

  return counts;
}
