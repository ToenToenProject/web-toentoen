"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ArrowRightLeft, Check, KeyRound, Laptop, UserCheck, X } from "lucide-react";
import { useNotifications } from "@/context/NotificationContext";
import { assignmentService } from "@/services/assignmentService";
import { deviceService } from "@/services/deviceService";

export const NotificationPopupModal: React.FC = () => {
  const { activePopup, dismissPopup, navigateToNotification } = useNotifications();
  const [busy, setBusy] = useState(false);
  const [isPrimaryDevice, setIsPrimaryDevice] = useState(false);
  const [deviceError, setDeviceError] = useState("");

  const isDeviceRequest = activePopup?.type === "DEVICE_LOGIN_REQUEST";
  const parsedMeta = (() => {
    const raw = activePopup?.metadata;
    if (!raw) return null;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return raw;
  })();
  const deviceRequestId = isDeviceRequest
    ? parsedMeta?.requestId || activePopup?.entityId || null
    : null;

  useEffect(() => {
    setDeviceError("");
    if (!isDeviceRequest) {
      setIsPrimaryDevice(false);
      return;
    }
    deviceService
      .getStatus()
      .then((res) => setIsPrimaryDevice(Boolean(res.isPrimary)))
      .catch(() => setIsPrimaryDevice(false));
  }, [isDeviceRequest, activePopup?.id]);

  if (!activePopup) return null;

  const isUrgent = activePopup.type === "SLA_URGENT";
  const isTakeOver = activePopup.type === "CASE_TAKEN_OVER";
  const isTransfer = activePopup.type.startsWith("TRANSFER_");
  const transferId = activePopup.type === "TRANSFER_REQUEST" ? activePopup.metadata?.transferId : null;

  const handleDeviceDecision = async (approve: boolean) => {
    if (!deviceRequestId) return;
    setBusy(true);
    setDeviceError("");
    try {
      await deviceService.reviewRequest(deviceRequestId, approve ? "APPROVED" : "REJECTED");
      await dismissPopup(activePopup.id);
    } catch (e: any) {
      setDeviceError(e?.message || "This request may have already been reviewed.");
    } finally {
      setBusy(false);
    }
  };

  const handleTransferDecision = async (approve: boolean) => {
    if (!transferId) return;
    setBusy(true);
    try {
      if (approve) {
        await assignmentService.approveTransfer(transferId);
      } else {
        await assignmentService.declineTransfer(transferId);
      }
      await dismissPopup(activePopup.id);
    } catch {
      await dismissPopup(activePopup.id);
    } finally {
      setBusy(false);
    }
  };

  const Icon = isUrgent
    ? AlertTriangle
    : isTakeOver
      ? UserCheck
      : isDeviceRequest
        ? Laptop
        : isTransfer
          ? ArrowRightLeft
          : KeyRound;

  const accentBg = isUrgent
    ? "bg-red-100 text-red-600"
    : isTakeOver
      ? "bg-amber-100 text-amber-700"
      : isDeviceRequest
        ? "bg-teal-100 text-[#007A74]"
        : "bg-teal-100 text-teal-700";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${accentBg}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 block">
                Important Notice
              </span>
              <h3 className="text-sm font-bold text-gray-900 leading-tight">{activePopup.title}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => dismissPopup(activePopup.id)}
            aria-label="Close"
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-2">
          <p className="text-sm text-gray-700 leading-relaxed">{activePopup.message}</p>
          {deviceError && (
            <p className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {deviceError}
            </p>
          )}
        </div>

        <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex flex-wrap items-center justify-end gap-2">
          {deviceRequestId && (
            isPrimaryDevice ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDeviceDecision(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  No
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDeviceDecision(true)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Yes
                </button>
              </>
            ) : (
              <span className="text-[11px] text-amber-700 font-medium mr-auto">
                Open your Primary Device to approve or reject this request.
              </span>
            )
          )}
          {transferId && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTransferDecision(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50 cursor-pointer"
              >
                Decline Transfer
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTransferDecision(true)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Approve Transfer
              </button>
            </>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => dismissPopup(activePopup.id)}
            className="px-4 py-2 rounded-lg text-xs font-semibold border border-gray-300 text-gray-700 bg-white hover:bg-gray-100 transition-colors cursor-pointer"
          >
            OK / Close
          </button>
          {activePopup.actionUrl && (
            <button
              type="button"
              disabled={busy}
              onClick={() => navigateToNotification(activePopup)}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#00A896] hover:bg-[#008f80] text-white transition-colors cursor-pointer"
            >
              View Details
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
