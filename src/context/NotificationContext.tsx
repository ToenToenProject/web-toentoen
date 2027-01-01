"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { getOpsSocket } from "@/lib/socket";
import { getDeviceHeaders } from "@/lib/deviceIdentity";

export interface OpsNotification {
  id: string;
  recipientId: string;
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  actionUrl?: string | null;
  metadata?: Record<string, any> | null;
  requiresPopup: boolean;
  popupDismissed: boolean;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

interface NotificationContextType {
  notifications: OpsNotification[];
  unreadCount: number;
  activePopup: OpsNotification | null;
  isLoading: boolean;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  dismissPopup: (id: string) => Promise<void>;
  openPopup: (notif: OpsNotification) => void;
  navigateToNotification: (notif: OpsNotification) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  unreadCount: 0,
  activePopup: null,
  isLoading: false,
  refreshNotifications: async () => {},
  markAsRead: async () => {},
  markAllAsRead: async () => {},
  dismissPopup: async () => {},
  openPopup: () => {},
  navigateToNotification: async () => {},
});

function getAuthHeaders(): Record<string, string> {
  if (typeof window === "undefined") return { "Content-Type": "application/json" };
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}),
    ...getDeviceHeaders(),
  };
}

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const router = useRouter();
  const [notifications, setNotifications] = useState<OpsNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [popupQueue, setPopupQueue] = useState<OpsNotification[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const isSpvOrCLevel = useMemo(() => {
    const r = String(user?.role || "").toUpperCase();
    return ["ADMIN_SPV", "SUPERVISOR_ADMIN", "C_LEVEL", "CEO", "COO", "CMO"].includes(r);
  }, [user?.role]);

  const resolveActionUrl = useCallback(
    (rawUrl?: string | null): string | null => {
      if (!rawUrl) return null;
      const prefix = isSpvOrCLevel ? "/admin/supervisor" : "/admin/staff";
      if (rawUrl.startsWith("/admin/dashboard")) {
        return rawUrl.replace("/admin/dashboard", prefix);
      }
      if (rawUrl.startsWith("/admin/inbox")) {
        return rawUrl.replace("/admin/inbox", `${prefix}/inbox`);
      }
      if (rawUrl.startsWith("/admin/report")) {
        return rawUrl.replace("/admin/report", `${prefix}/report`);
      }
      if (rawUrl.startsWith("/admin/contact")) {
        return rawUrl.replace("/admin/contact", `${prefix}/contact`);
      }
      if (rawUrl.startsWith("/admin/kyc")) {
        return isSpvOrCLevel
          ? rawUrl.replace("/admin/kyc", "/admin/supervisor/kyc")
          : "/admin/staff/users";
      }
      if (!isSpvOrCLevel && rawUrl.startsWith("/admin/supervisor/")) {
        const sub = rawUrl.replace("/admin/supervisor/", "");
        if (["inbox", "report", "contact", "banned"].some((p) => sub.startsWith(p))) {
          return `/admin/staff/${sub}`;
        }
      }
      return rawUrl;
    },
    [isSpvOrCLevel]
  );

  const refreshNotifications = useCallback(async () => {
    if (!user?.id) return;
    setIsLoading(true);
    try {
      const res = await fetch("/api/proxy/notifications?limit=30", {
        credentials: "include",
        headers: getAuthHeaders(),
      });
      if (!res.ok) return;
      const json = await res.json();
      const data = json?.data;
      if (data) {
        setNotifications(Array.isArray(data.items) ? data.items : []);
        setUnreadCount(typeof data.unreadCount === "number" ? data.unreadCount : 0);
        if (Array.isArray(data.pendingPopups) && data.pendingPopups.length > 0) {
          setPopupQueue((prev) => {
            const existingIds = new Set(prev.map((p) => p.id));
            const merged = [...prev];
            for (const p of data.pendingPopups) {
              if (p.type === "DEVICE_LOGIN_REQUEST") continue;
              if (!existingIds.has(p.id)) merged.push(p);
            }
            return merged;
          });
        }
      }
    } catch {
      // Ignore network failure silently
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setNotifications([]);
      setUnreadCount(0);
      setPopupQueue([]);
      return;
    }

    refreshNotifications();

    const socket = getOpsSocket();
    const joinRoom = () => {
      socket.emit("notifications:join", { userId: user.id });
    };

    const handleNewNotification = (notif: OpsNotification) => {
      setNotifications((prev) => {
        if (prev.some((n) => n.id === notif.id)) return prev;
        return [notif, ...prev].slice(0, 50);
      });
      if (!notif.isRead) {
        setUnreadCount((c) => c + 1);
      }
      if (notif.requiresPopup && !notif.popupDismissed && notif.type !== "DEVICE_LOGIN_REQUEST") {
        setPopupQueue((prev) => (prev.some((p) => p.id === notif.id) ? prev : [notif, ...prev]));
      }
    };

    socket.on("connect", joinRoom);
    socket.on("notification:new", handleNewNotification);
    if (!socket.connected) {
      socket.connect();
    } else {
      joinRoom();
    }

    return () => {
      socket.off("connect", joinRoom);
      socket.off("notification:new", handleNewNotification);
    };
  }, [user?.id, refreshNotifications]);

  const markAsRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: n.readAt || new Date().toISOString() } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await fetch(`/api/proxy/notifications/${encodeURIComponent(id)}/read`, {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(),
      });
    } catch {
      // Ignore
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, readAt: n.readAt || new Date().toISOString() })));
    setUnreadCount(0);
    try {
      await fetch("/api/proxy/notifications/read-all", {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(),
      });
    } catch {
      // Ignore
    }
  }, []);

  const dismissPopup = useCallback(async (id: string) => {
    setPopupQueue((prev) => prev.filter((p) => p.id !== id));
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, popupDismissed: true } : n)));
    try {
      await fetch(`/api/proxy/notifications/${encodeURIComponent(id)}/dismiss-popup`, {
        method: "PATCH",
        credentials: "include",
        headers: getAuthHeaders(),
      });
    } catch {
      // Ignore
    }
  }, []);

  const openPopup = useCallback((notif: OpsNotification) => {
    setPopupQueue((prev) => [notif, ...prev.filter((p) => p.id !== notif.id)]);
  }, []);

  const navigateToNotification = useCallback(
    async (notif: OpsNotification) => {
      if (!notif.isRead) {
        await markAsRead(notif.id);
      }
      if (notif.requiresPopup && !notif.popupDismissed) {
        await dismissPopup(notif.id);
      }
      const getFallbackUrl = (): string | null => {
        switch (notif.type) {
          case "WORK_HOURS_OVERTIME":
          case "WORK_HOURS_FORGOT_LOGOUT":
          case "WORK_HOURS_EARLY_LOGOUT":
          case "WORK_HOURS_SCHEDULE":
            return "/work-hours?tab=approvals";
          case "WORK_HOURS_DECISION":
            return "/work-hours";
          case "DEVICE_DECISION":
            return "/devices";
          case "CHAT_NEW":
          case "CHAT_MESSAGE":
            return "/admin/inbox";
          case "REPORT_NEW":
          case "TICKET_NEW":
          case "SLA_WARNING":
          case "SLA_URGENT":
            return "/admin/report";
          case "CONTACT_NEW":
            return "/admin/contact";
          case "KYC_SUBMISSION":
            return "/admin/kyc";
          case "UNBAN_REQUEST":
            return "/admin/supervisor/banned";
          case "PASSWORD_REQUEST":
            return "/admin/supervisor/users";
          case "TRANSFER_REQUEST":
          case "TRANSFER_APPROVED":
          case "TRANSFER_DECLINED":
          case "TRANSFER_EXPIRED":
          case "CASE_TAKEN_OVER":
          case "CASE_REASSIGNED": {
            const et = String(notif.entityType || "").toUpperCase();
            if (et === "CHAT") return "/admin/inbox";
            if (et === "CONTACT") return "/admin/contact";
            return "/admin/report";
          }
          default:
            return null;
        }
      };

      const target = resolveActionUrl(notif.actionUrl || getFallbackUrl());
      if (target) {
        if (target.startsWith("/work-hours") && typeof window !== "undefined") {
          const qs = target.includes("?") ? target.split("?")[1] : "";
          const tabVal = new URLSearchParams(qs).get("tab") || "my";
          window.dispatchEvent(new CustomEvent("work-hours:tab", { detail: tabVal }));
        }
        router.push(target);
      }
    },
    [markAsRead, dismissPopup, resolveActionUrl, router]
  );

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        activePopup: popupQueue[0] || null,
        isLoading,
        refreshNotifications,
        markAsRead,
        markAllAsRead,
        dismissPopup,
        openPopup,
        navigateToNotification,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
