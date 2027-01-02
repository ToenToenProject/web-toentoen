"use client";

import React, { useState } from "react";
import { Check, Edit3, ExternalLink, Loader2, X } from "lucide-react";
import { workHoursService, type WorkApprovalItem } from "@/services/workHoursService";
import { CustomTimePicker } from "@/components/ui/CustomTimePicker";

interface PendingBypassApprovalsSectionProps {
  overview?: { working: number; bypassed: number; overtime: number };
  requests: WorkApprovalItem[];
  onUpdated: () => Promise<void>;
}

function formatHoursShort(seconds?: number): string {
  if (seconds == null) return "—";
  const hrs = Math.round((seconds / 3600) * 10) / 10;
  return `${hrs} ${hrs === 1 ? "hour" : "hours"}`;
}

export const PendingBypassApprovalsSection: React.FC<PendingBypassApprovalsSectionProps> = ({
  overview,
  requests,
  onUpdated,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modStart, setModStart] = useState("12:00");
  const [modEnd, setModEnd] = useState("15:00");
  const [modExemptionHrs, setModExemptionHrs] = useState("2");
  const [modNotes, setModNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleAction = async (
    req: WorkApprovalItem,
    action: "APPROVE" | "REJECT" | "MODIFY"
  ) => {
    setBusyId(req.id);
    setError(null);
    try {
      await workHoursService.reviewBypassRequest(req.id, {
        action,
        reviewNotes: modNotes.trim() || undefined,
        ...(action === "MODIFY" && req.type === "SCHEDULE_RELEASE"
          ? { modifiedStartTime: modStart, modifiedEndTime: modEnd }
          : {}),
        ...(action === "MODIFY" && req.type === "WORK_HOUR_EXEMPTION"
          ? { modifiedExemptionMinutes: Math.max(5, Math.round(Number(modExemptionHrs || 1) * 60)) }
          : {}),
      });
      setEditingId(null);
      setModNotes("");
      await onUpdated();
    } catch (err: any) {
      setError(err?.message || "Failed to review request.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Today's Attendance Overview Strip */}
      {overview && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Today&apos;s Attendance Overview
          </h3>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-teal-100 bg-teal-50/40 px-4 py-3">
              <div className="text-2xl font-bold text-[#007A74] tabular-nums">{overview.working}</div>
              <div className="text-xs font-medium text-slate-600 mt-0.5">Working</div>
            </div>
            <div className="rounded-xl border border-amber-100 bg-amber-50/50 px-4 py-3">
              <div className="text-2xl font-bold text-amber-700 tabular-nums">{overview.bypassed}</div>
              <div className="text-xs font-medium text-slate-600 mt-0.5">Bypassed</div>
            </div>
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 px-4 py-3">
              <div className="text-2xl font-bold text-indigo-700 tabular-nums">{overview.overtime}</div>
              <div className="text-xs font-medium text-slate-600 mt-0.5">Overtime</div>
            </div>
          </div>
        </div>
      )}

      {/* Pending Schedule Release & Working Hour Exemption Cards */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Pending Schedule Release &amp; Exemption Requests ({requests.length})
          </h3>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 font-medium">
            {error}
          </div>
        )}

        {requests.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">
            No pending Schedule Release or Working Hour Exemption requests.
          </p>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const isRelease = req.type === "SCHEDULE_RELEASE";
              const isEditing = editingId === req.id;

              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-4 space-y-3"
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {req.user?.name || "Staff"}
                      </div>
                      <div className="text-[11.5px] text-slate-500 mt-0.5">
                        {isRelease ? "Schedule Release" : "Working Hour Exemption"} · {req.workDate}
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-semibold">
                      Pending
                    </span>
                  </div>

                  {/* Key Metrics Pair (Matches Executive Mockup) */}
                  <div className="grid grid-cols-2 gap-3 bg-white rounded-lg border border-slate-200/80 p-3">
                    {isRelease ? (
                      <>
                        <div>
                          <div className="text-[11px] text-slate-500">Requested period</div>
                          <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                            {req.requestedStartTime || "--"}–{req.requestedEndTime || "--"}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Return time</div>
                          <div className="text-sm font-bold text-[#007A74] tabular-nums mt-0.5">
                            {req.requestedEndTime || "--"} WIB
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <div className="text-[11px] text-slate-500">Remaining hours</div>
                          <div className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                            {formatHoursShort(req.remainingWorkSeconds)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500">Requested exemption</div>
                          <div className="text-sm font-bold text-[#007A74] tabular-nums mt-0.5">
                            {((req.requestedExemptionMinutes || 0) / 60).toFixed(1)} hours
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Reason & Proof */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                    <p>
                      <span className="text-slate-400 font-medium">Reason:</span> {req.reason}
                    </p>
                    {req.proofUrl && (
                      <a
                        href={req.proofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#007A74] hover:underline shrink-0"
                      >
                        View Proof
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {/* Inline Modify Editor */}
                  {isEditing ? (
                    <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-3.5 space-y-3">
                      <div className="text-xs font-bold text-[#007A74]">
                        Modify Request (Will be sent to staff for Accept / Decline)
                      </div>
                      {isRelease ? (
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              New Start Time
                            </label>
                            <CustomTimePicker value={modStart} onChange={setModStart} />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              New Return Time
                            </label>
                            <CustomTimePicker value={modEnd} onChange={setModEnd} />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Approved Exemption (Hours)
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            max="8"
                            value={modExemptionHrs}
                            onChange={(e) => setModExemptionHrs(e.target.value)}
                            className="w-36 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                          />
                        </div>
                      )}
                      <input
                        type="text"
                        value={modNotes}
                        onChange={(e) => setModNotes(e.target.value)}
                        placeholder="Optional note for staff..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleAction(req, "MODIFY")}
                          className="px-3.5 py-1.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Send Modified Offer
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Approve / Modify / Reject Action Row */
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleAction(req, "APPROVE")}
                        className="h-9 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {busyId === req.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => {
                          setEditingId(req.id);
                          setModStart(req.requestedStartTime || "12:00");
                          setModEnd(req.requestedEndTime || "15:00");
                          setModExemptionHrs(
                            String(
                              Math.max(0.5, Math.round(((req.requestedExemptionMinutes || 60) / 60) * 10) / 10)
                            )
                          );
                          setModNotes("");
                        }}
                        className="h-9 rounded-lg border border-teal-200 bg-teal-50/60 hover:bg-teal-100/70 text-[#007A74] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Modify
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() => handleAction(req, "REJECT")}
                        className="h-9 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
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
  );
};
