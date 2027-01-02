"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Laptop,
  RefreshCw,
  Smartphone,
  X,
} from "lucide-react";
import {
  deviceService,
  type DeviceRegistrationRequestItem,
  type TrustedDeviceItem,
} from "@/services/deviceService";

function getDeviceIcon(name: string) {
  if (/Android|iOS|iPhone|iPad/i.test(name)) return Smartphone;
  return Laptop;
}

export const DeviceManagementPanel: React.FC = () => {
  const [devices, setDevices] = useState<TrustedDeviceItem[]>([]);
  const [pendingRequests, setPendingRequests] = useState<DeviceRegistrationRequestItem[]>([]);
  const [maxDevices, setMaxDevices] = useState(3);
  const [isCurrentPrimary, setIsCurrentPrimary] = useState(false);
  const [loading, setLoading] = useState(true);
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
    } catch (e: unknown) {
      setFeedback({
        type: "err",
        text: e instanceof Error ? e.message : "Failed to load trusted devices.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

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
    } catch (e: unknown) {
      flash("err", e instanceof Error ? e.message : "Failed to set Primary Device.");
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
    } catch (e: unknown) {
      flash("err", e instanceof Error ? e.message : "Failed to transfer Primary Device.");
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
    } catch (e: unknown) {
      flash("err", e instanceof Error ? e.message : "Failed to remove device.");
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewRequest = async (
    req: DeviceRegistrationRequestItem,
    decision: "APPROVED" | "REJECTED"
  ) => {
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
    } catch (e: unknown) {
      flash("err", e instanceof Error ? e.message : "Failed to process request.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="text-[22px] font-semibold text-slate-900 tracking-[-0.02em] leading-tight">
            Device Management
          </h1>
          <p className="text-[13px] text-slate-500 mt-1">
            Review and control the browsers and devices authorized to sign in to your account.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDevices}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Transient Feedback */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-lg px-4 py-2.5 text-xs font-medium border ${
            feedback.type === "ok"
              ? "bg-emerald-50/70 border-emerald-200/80 text-emerald-800"
              : "bg-rose-50/70 border-rose-200/80 text-rose-700"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 2-Column Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {devices.length === 0 && !loading && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">No primary device configured</p>
                <p className="text-xs text-slate-500">
                  Designate this browser as your primary device to authorize future logins.
                </p>
              </div>
              <button
                type="button"
                disabled={busyId === "set-first-primary"}
                onClick={handleSetCurrentPrimary}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
              >
                Set as Primary
              </button>
            </div>
          )}

          {devices.length > 0 && !isCurrentPrimary && (
            <div className="rounded-lg bg-amber-50/70 border border-amber-200/80 px-4 py-3 text-xs text-amber-900 leading-relaxed">
              Signed in from a secondary device. Switch to your{" "}
              <span className="font-semibold">Primary Device</span> to approve new sign-ins, revoke
              access, or transfer primary ownership.
            </div>
          )}

          {/* Pending Requests */}
          {pendingRequests.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <h2 className="text-xs font-semibold text-slate-900">
                    Pending Approval ({pendingRequests.length})
                  </h2>
                </div>
                <span className="text-[11px] text-slate-400">Requires primary device</span>
              </div>
              <div className="divide-y divide-slate-100">
                {pendingRequests.map((req) => {
                  const Icon = getDeviceIcon(req.deviceName);
                  return (
                    <div
                      key={req.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-slate-900 truncate">
                            {req.deviceName}
                          </p>
                          <p className="text-[11.5px] text-slate-500 mt-0.5 tabular-nums">
                            Requested{" "}
                            {new Date(req.createdAt).toLocaleString("en-GB", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                            {req.ipAddress ? ` · IP ${req.ipAddress}` : ""}
                          </p>
                        </div>
                      </div>
                      {isCurrentPrimary && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => handleReviewRequest(req, "REJECTED")}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            disabled={busyId === req.id}
                            onClick={() => handleReviewRequest(req, "APPROVED")}
                            className="px-3 py-1.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Trusted Devices List */}
          <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-teal-100/80 bg-teal-50/40 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#00A896]" />
                <h2 className="text-[13px] font-semibold text-slate-900">Trusted Devices</h2>
              </div>
              <span className="text-[11px] font-medium text-[#007A74]/80">
                {devices.length} / {maxDevices} active
              </span>
            </div>

            {loading && devices.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-slate-400">
                Loading trusted devices...
              </div>
            ) : devices.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-slate-400">
                No trusted devices registered yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {devices.map((d) => {
                  const Icon = getDeviceIcon(d.deviceName);
                  return (
                    <div
                      key={d.id}
                      className={`px-5 py-4 flex flex-wrap items-center justify-between gap-4 transition-colors ${
                        d.isPrimary ? "bg-teal-50/20 hover:bg-teal-50/35" : "hover:bg-slate-50/70"
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            d.isPrimary
                              ? "bg-[#00A896] text-white shadow-xs"
                              : d.isCurrentDevice
                                ? "bg-teal-50 text-[#007A74] ring-1 ring-teal-200/80"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13.5px] font-semibold text-slate-900 tracking-[-0.01em]">
                              {d.deviceName}
                            </span>

                            {d.isPrimary && (
                              <span className="px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200/90 text-[#007A74] text-[10.5px] font-semibold">
                                Primary
                              </span>
                            )}

                            {d.isCurrentDevice && (
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10.5px] font-medium">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Current session
                              </span>
                            )}
                          </div>

                          <p className="text-[11.5px] text-slate-500 mt-0.5 tabular-nums">
                            Last active{" "}
                            {new Date(d.lastActiveAt).toLocaleString("en-GB", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                            {d.ipAddress ? ` · ${d.ipAddress}` : ""}
                          </p>
                        </div>
                      </div>

                      {isCurrentPrimary && !d.isPrimary && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => handleTransferPrimary(d)}
                            className="px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50/70 text-[#007A74] hover:bg-[#00A896] hover:text-white hover:border-[#00A896] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                            title="Transfer Primary Device ownership to this device"
                          >
                            Set as Primary
                          </button>
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => handleRemoveDevice(d)}
                            className="px-3 py-1.5 rounded-lg border border-rose-200/90 bg-rose-50/40 text-rose-600 hover:bg-rose-500 hover:text-white hover:border-rose-500 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                            title="Revoke device access"
                            aria-label="Revoke device access"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Contextual Policy Column */}
        <aside className="lg:col-span-4 rounded-2xl border border-teal-100 bg-gradient-to-b from-teal-50/60 via-white to-white shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#007A74]">
                Access Policy
              </h3>
              <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                {devices.length} of {maxDevices} slots
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-teal-100/80 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#00A896] transition-all duration-300"
                style={{ width: `${Math.min(100, (devices.length / Math.max(1, maxDevices)) * 100)}%` }}
              />
            </div>
          </div>

          <ul className="space-y-3 text-xs text-slate-600 leading-relaxed">
            <li className="flex items-start gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00A896] mt-1.5 shrink-0" />
              <span>
                Your <strong className="font-semibold text-slate-800">Primary Device</strong>{" "}
                controls approvals for new browsers and cannot be removed directly.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00A896] mt-1.5 shrink-0" />
              <span>
                You can keep up to{" "}
                <strong className="font-semibold text-slate-800">{maxDevices} trusted devices</strong>{" "}
                registered at a time.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00A896] mt-1.5 shrink-0" />
              <span>
                Removing a device immediately invalidates its access and requires re-approval on
                future sign-ins.
              </span>
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
};
