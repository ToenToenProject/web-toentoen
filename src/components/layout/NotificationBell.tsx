"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bell,
  CheckCheck,
  AlertTriangle,
  MessageSquare,
  FileWarning,
  Ticket,
  Mail,
  ShieldCheck,
  ArrowRightLeft,
  KeyRound,
  Laptop,
  UserCheck,
} from "lucide-react";
import { OpsNotification, useNotifications } from "@/context/NotificationContext";

function formatRelativeTime(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function getNotifBadge(type: string) {
  switch (type) {
    case "SLA_URGENT":
      return { icon: AlertTriangle, bg: "bg-red-100", text: "text-red-600" };
    case "SLA_WARNING":
      return { icon: AlertTriangle, bg: "bg-amber-100", text: "text-amber-600" };
    case "REPORT_NEW":
      return { icon: FileWarning, bg: "bg-rose-100", text: "text-rose-600" };
    case "TICKET_NEW":
      return { icon: Ticket, bg: "bg-orange-100", text: "text-orange-600" };
    case "CHAT_NEW":
    case "CHAT_MESSAGE":
      return { icon: MessageSquare, bg: "bg-teal-100", text: "text-teal-600" };
    case "CONTACT_NEW":
      return { icon: Mail, bg: "bg-sky-100", text: "text-sky-600" };
    case "KYC_SUBMISSION":
      return { icon: ShieldCheck, bg: "bg-indigo-100", text: "text-indigo-600" };
    case "TRANSFER_REQUEST":
    case "TRANSFER_APPROVED":
    case "TRANSFER_DECLINED":
    case "TRANSFER_EXPIRED":
      return { icon: ArrowRightLeft, bg: "bg-purple-100", text: "text-purple-600" };
    case "CASE_TAKEN_OVER":
    case "CASE_REASSIGNED":
      return { icon: UserCheck, bg: "bg-amber-100", text: "text-amber-700" };
    case "PASSWORD_REQUEST":
      return { icon: KeyRound, bg: "bg-slate-100", text: "text-slate-700" };
    case "DEVICE_LOGIN_REQUEST":
    case "DEVICE_DECISION":
      return { icon: Laptop, bg: "bg-teal-100", text: "text-[#007A74]" };
    default:
      return { icon: Bell, bg: "bg-gray-100", text: "text-gray-600" };
  }
}

export const NotificationBell: React.FC = () => {
  const { notifications, unreadCount, markAllAsRead, navigateToNotification } = useNotifications();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = async (notif: OpsNotification) => {
    setOpen(false);
    await navigateToNotification(notif);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        title="Notifications"
        className="relative p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 hover:text-gray-900 transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-xs">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50/70">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-gray-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-teal-100 text-teal-800">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="text-xs font-medium text-[#00A896] hover:text-[#008f80] flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-sm text-gray-500">
                No notifications yet.
              </div>
            ) : (
              notifications.map((n) => {
                const { icon: Icon, bg, text } = getNotifBadge(n.type);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleSelect(n)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-gray-50 transition-colors cursor-pointer ${
                      !n.isRead ? "bg-teal-50/40" : "bg-white"
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg ${bg} ${text} flex items-center justify-center shrink-0 mt-0.5`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-xs truncate ${!n.isRead ? "font-bold text-gray-900" : "font-semibold text-gray-700"}`}>
                          {n.title}
                        </p>
                        <span className="text-[10px] text-gray-400 shrink-0">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">{n.message}</p>
                    </div>
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#00A896] shrink-0 mt-2" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
