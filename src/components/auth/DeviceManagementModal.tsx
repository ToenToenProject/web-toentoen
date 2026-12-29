"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Crown,
  Laptop,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import {
  deviceService,
  type DeviceRegistrationRequestItem,
  type TrustedDeviceItem,
} from "@/services/deviceService";

interface DeviceManagementModalProps {
  open: boolean;
  onClose: () => void;
}

function getDeviceIcon(name: string) {
  if (/Android|iOS|iPhone|iPad/i.test(name)) return Smartphone;
  return Laptop;
}

export const DeviceManagementModal: React.FC<DeviceManagementModalProps> = ({ open, onClose }) => {
  const [devices, setDevices] = useState<TrustedDeviceItem[]>([]);
  const [pendingRequests, setPendingRequests] = useState<DeviceRegistrationRequestItem[]>([]);
  const [maxDevices, setMaxDevices] = useState(3);
  const [isCurrentPrimary, setIsCurrentPrimary] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadDevices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await deviceService.listDevices();
      setDevices(res.devices || []);
      setPendingRequests(res.pendingRequests || []);
      setMaxDevices(res.maxDevices || 3);
      setIsCurrentPrimary(Boolean(res.isCurrentPrimary));
    } catch (e: any) {
      setFeedback({ type: "err", text: e?.message || "Failed to load trusted devices." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setFeedback(null);
      loadDevices();
    }
  }, [open, loadDevices]);

  if (!open) return null;

  const flash = (type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSetCurrentPrimary = async () => {
    setBusyId("set-first-primary");
    try {
      const res = await deviceService.setPrimary();
      flash("ok", res.message || "This device is now your Primary Device.");
      await loadDevices();
    } catch (e: any) {
      flash("err", e?.message || "Failed to set Primary Device.");
    } finally {
      setBusyId(null);
    }
  };

  const handleTransferPrimary = async (device: TrustedDeviceItem) => {
    setBusyId(device.id);
    try {
      await deviceService.transferPrimary(device.id);
      flash("ok", `Primary Device transferred to ${device.deviceName}.`);
      await loadDevices();
    } catch (e: any) {
      flash("err", e?.message || "Failed to transfer Primary Device.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveDevice = async (device: TrustedDeviceItem) => {
    setBusyId(device.id);
    try {
      await deviceService.removeDevice(device.id);
      flash("ok", `${device.deviceName} has been removed.`);
      await loadDevices();
    } catch (e: any) {
      flash("err", e?.message || "Failed to remove device.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewRequest = async (req: DeviceRegistrationRequestItem, decision: "APPROVED" | "REJECTED") => {
    setBusyId(req.id);
    try {
      await deviceService.reviewRequest(req.id, decision);
      flash(
        "ok",
        decision === "APPROVED"
          ? `${req.deviceName} has been approved.`
          : `Request from ${req.deviceName} was rejected.`
      );
      await loadDevices();
    } catch (e: any) {
      flash("err", e?.message || "Failed to process request.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200/80 text-[#007A74] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-gray-900">Device Management</h3>
                <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold tabular-nums">
                  {devices.length} / {maxDevices} Devices
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Manage trusted devices allowed to access your account (maximum {maxDevices} devices).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={loadDevices}
              disabled={loading}
              className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
              title="Refresh devices"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#F8FAFB] custom-scrollbar">
          {feedback && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
                feedback.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {devices.length === 0 && !loading && (
            <div className="bg-white border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-xs text-gray-700 space-y-1">
                <p className="font-bold text-gray-900">No Primary Device Set Yet</p>
                <p className="text-gray-500">
                  Set this browser as your Primary Device to approve new logins and protect your account.
                </p>
              </div>
              <button
                type="button"
                disabled={busyId === "set-first-primary"}
                onClick={handleSetCurrentPrimary}
                className="px-3.5 py-2 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-50"
              >
                Set This as Primary
              </button>
            </div>
          )}

          {devices.length > 0 && !isCurrentPrimary && (
            <div className="rounded-xl bg-amber-50/80 border border-amber-200 px-4 py-2.5 text-xs text-amber-800">
              You are viewing from a secondary device. Switch to your <strong>Primary Device</strong> to
              approve new requests, remove devices, or transfer primary ownership.
            </div>
          )}

          {/* Pending Requests */}
          {pendingRequests.length > 0 && (
            <div className="bg-white border border-teal-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-teal-50/70 border-b border-teal-100 flex items-center justify-between">
                <span className="text-xs font-bold text-[#007A74]">
                  Pending Device Requests ({pendingRequests.length})
                </span>
              </div>
              <div className="divide-y divide-gray-100">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-gray-900">{req.deviceName}</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        Requested {new Date(req.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                        {req.ipAddress ? ` • IP ${req.ipAddress}` : ""}
                      </p>
                    </div>
                    {isCurrentPrimary && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleReviewRequest(req, "REJECTED")}
                          className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleReviewRequest(req, "APPROVED")}
                          className="px-3 py-1.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Approved Devices List */}
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 text-xs font-bold text-gray-700">
              Registered Devices
            </div>
            {loading && devices.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">Loading devices...</div>
            ) : devices.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">
                No registered devices yet.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {devices.map((d) => {
                  const Icon = getDeviceIcon(d.deviceName);
                  return (
                    <div
                      key={d.id}
                      className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            d.isPrimary
                              ? "bg-teal-50 text-[#007A74] border border-teal-200/80"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-gray-900">{d.deviceName}</span>
                            {d.isPrimary && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-[#007A74] text-[10px] font-bold">
                                <Crown className="w-3 h-3" />
                                Primary Device
                              </span>
                            )}
                            {d.isCurrentDevice && (
                              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[10px] font-semibold">
                                This Device
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            Last active:{" "}
                            {new Date(d.lastActiveAt).toLocaleString("en-GB", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                            {d.ipAddress ? ` • IP ${d.ipAddress}` : ""}
                          </p>
                        </div>
                      </div>

                      {isCurrentPrimary && !d.isPrimary && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => handleTransferPrimary(d)}
                            className="px-2.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100 text-[#007A74] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            title="Transfer Primary Device ownership to this device"
                          >
                            Set as Primary
                          </button>
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => handleRemoveDevice(d)}
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                            title="Remove device"
                            aria-label="Remove device"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
