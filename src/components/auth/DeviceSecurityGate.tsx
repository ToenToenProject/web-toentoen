"use client";

import React, { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Clock, Laptop, LogOut, ShieldAlert, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { deviceService, type DeviceStatusResponse } from "@/services/deviceService";

const DISMISS_KEY_PREFIX = "toentoen_primary_prompt_dismissed_";

export const DeviceSecurityGate: React.FC = () => {
  const { user, logout } = useAuth();
  const pathname = usePathname() || "";
  const [statusData, setStatusData] = useState<DeviceStatusResponse | null>(null);
  const [dismissedFirstPrompt, setDismissedFirstPrompt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const isPublicRoute =
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/about") ||
    pathname.startsWith("/product") ||
    pathname.startsWith("/news") ||
    pathname.startsWith("/team") ||
    pathname.startsWith("/contact-us") ||
    pathname.startsWith("/privacy-policy") ||
    pathname.startsWith("/terms-of-service");

  const fetchStatus = useCallback(async () => {
    if (!user?.id || isPublicRoute) return;
    try {
      const res = await deviceService.getStatus();
      setStatusData(res);
      setErrorMsg("");
    } catch {
      // Ignore transient network errors
    }
  }, [user?.id, isPublicRoute]);

  useEffect(() => {
    if (!user?.id || isPublicRoute) {
      setStatusData(null);
      return;
    }
    try {
      const flag = sessionStorage.getItem(`${DISMISS_KEY_PREFIX}${user.id}`);
      setDismissedFirstPrompt(flag === "1");
    } catch {}
    fetchStatus();
  }, [user?.id, isPublicRoute, fetchStatus]);

  // Poll every 3 seconds when waiting for Primary Device approval
  useEffect(() => {
    if (!user?.id || isPublicRoute) return;
    if (statusData?.deviceStatus !== "PENDING_APPROVAL") return;
    const timer = setInterval(fetchStatus, 3000);
    return () => clearInterval(timer);
  }, [user?.id, isPublicRoute, statusData?.deviceStatus, fetchStatus]);

  if (!user?.id || isPublicRoute || !statusData) return null;

  const deviceName = statusData.currentDevice?.deviceName || "This Device";

  // 1. First login with 0 devices: Ask if they want to set this device as Primary
  if (statusData.deviceStatus === "NO_PRIMARY_YET" && !dismissedFirstPrompt) {
    const handleConfirmPrimary = async () => {
      setBusy(true);
      setErrorMsg("");
      try {
        await deviceService.setPrimary();
        await fetchStatus();
      } catch (e: any) {
        setErrorMsg(e?.message || "Failed to set Primary Device.");
      } finally {
        setBusy(false);
      }
    };

    const handleDeclinePrimary = () => {
      try {
        sessionStorage.setItem(`${DISMISS_KEY_PREFIX}${user.id}`, "1");
      } catch {}
      setDismissedFirstPrompt(true);
    };

    return (
      <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 text-[#007A74] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#007A74] block">
                Device Security Setup
              </span>
              <h3 className="text-base font-bold text-gray-900">Set Primary Device</h3>
            </div>
          </div>

          <div className="px-6 py-4 space-y-3 text-xs text-gray-700 leading-relaxed">
            <p className="text-sm font-medium text-gray-900">
              Login detected on <span className="text-[#007A74] font-bold">{deviceName}</span>. Would you
              like to set this device as your Primary Device?
            </p>
            <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-3.5 space-y-1.5 text-[11px] text-gray-600">
              <p className="font-semibold text-gray-800">What is a Primary Device for?</p>
              <ul className="list-disc pl-4 space-y-1">
                <li>Approves or rejects login requests from new or unrecognized devices.</li>
                <li>Manages your trusted device list (maximum 3 devices) and transfers primary ownership.</li>
                <li>
                  Setting this device as Primary will automatically close active sessions on any other
                  devices without blocking them.
                </li>
              </ul>
            </div>
            {errorMsg && (
              <p className="text-xs font-medium text-rose-600">{errorMsg}</p>
            )}
          </div>

          <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleDeclinePrimary}
              className="px-4 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 text-xs font-semibold text-gray-700 cursor-pointer disabled:opacity-50"
            >
              No
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmPrimary}
              className="px-4 py-2 rounded-xl bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy ? "Setting up..." : "Yes, Set as Primary"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Unrecognized / Pending / Limit Reached: Gate workspace access until approved
  if (
    statusData.deviceStatus === "UNRECOGNIZED" ||
    statusData.deviceStatus === "PENDING_APPROVAL" ||
    statusData.deviceStatus === "LIMIT_REACHED"
  ) {
    const handleRequestRegistration = async () => {
      setBusy(true);
      setErrorMsg("");
      try {
        await deviceService.requestRegistration();
        await fetchStatus();
      } catch (e: any) {
        setErrorMsg(e?.message || "Failed to send device registration request.");
      } finally {
        setBusy(false);
      }
    };

    const isPending = statusData.deviceStatus === "PENDING_APPROVAL";
    const isLimitReached = statusData.deviceStatus === "LIMIT_REACHED";

    return (
      <div className="fixed inset-0 z-[120] flex items-center justify-center bg-gray-900/70 backdrop-blur-sm p-4">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isPending
                  ? "bg-amber-50 text-amber-600 border border-amber-200"
                  : "bg-rose-50 text-rose-600 border border-rose-200"
              }`}
            >
              {isPending ? <Clock className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                Device Verification Required
              </span>
              <h3 className="text-base font-bold text-gray-900">
                {isPending
                  ? "Waiting for Approval"
                  : isLimitReached
                    ? "Device Limit Reached (3/3)"
                    : "Unrecognized Device"}
              </h3>
            </div>
          </div>

          <div className="px-6 py-5 space-y-3.5 text-xs text-gray-700 leading-relaxed">
            <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200/80">
              <Laptop className="w-4 h-4 text-gray-500 shrink-0" />
              <span className="font-semibold text-gray-900">{deviceName}</span>
            </div>

            {isPending ? (
              <p>
                A registration request has been sent to your Primary Device (
                <strong>{statusData.primaryDeviceName || "Primary Device"}</strong>). Please open your
                Primary Device and approve the login notification to continue.
              </p>
            ) : isLimitReached ? (
              <p>
                Your account already has the maximum of <strong>{statusData.maxDevices} trusted devices</strong>.
                Please remove an existing device from your Primary Device (
                <strong>{statusData.primaryDeviceName || "Primary Device"}</strong>) before registering this
                device.
              </p>
            ) : (
              <p>
                This device is not recognized in your trusted devices list. Please submit a device
                registration request to your Primary Device (
                <strong>{statusData.primaryDeviceName || "Primary Device"}</strong>) to gain access.
              </p>
            )}

            {statusData.lastRequestStatus === "REJECTED" && !isPending && (
              <p className="text-rose-600 font-medium">
                Your previous registration request was rejected by the Primary Device.
              </p>
            )}

            {errorMsg && <p className="text-rose-600 font-medium">{errorMsg}</p>}
          </div>

          <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => logout()}
              className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 text-xs font-semibold text-gray-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log Out
            </button>

            {isPending ? (
              <button
                type="button"
                onClick={fetchStatus}
                className="px-4 py-2 rounded-xl bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold cursor-pointer"
              >
                Check Approval Status
              </button>
            ) : isLimitReached ? (
              <button
                type="button"
                onClick={fetchStatus}
                className="px-4 py-2 rounded-xl bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold cursor-pointer"
              >
                Check Again
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleRequestRegistration}
                className="px-4 py-2 rounded-xl bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? "Sending Request..." : "Request Device Registration"}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
