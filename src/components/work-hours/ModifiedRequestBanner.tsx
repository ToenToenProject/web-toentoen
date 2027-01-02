"use client";

import React, { useState } from "react";
import { Check, Clock, Loader2, X } from "lucide-react";
import { workHoursService, type WorkApprovalItem } from "@/services/workHoursService";

interface ModifiedRequestBannerProps {
  requests: WorkApprovalItem[];
  onResponded: () => Promise<void>;
}

export const ModifiedRequestBanner: React.FC<ModifiedRequestBannerProps> = ({
  requests,
  onResponded,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!requests || requests.length === 0) return null;

  const handleRespond = async (id: string, decision: "ACCEPT" | "DECLINE") => {
    setBusyId(id);
    setError(null);
    try {
      await workHoursService.respondToModifiedBypass(id, decision);
      await onResponded();
    } catch (err: any) {
      setError(err?.message || "Failed to respond to modified request.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-2.5">
      {requests.map((req) => {
        const isRelease = req.type === "SCHEDULE_RELEASE";
        const origLabel = isRelease
          ? `${req.requestedStartTime || "--"}–${req.requestedEndTime || "--"} WIB`
          : `${((req.requestedExemptionMinutes || 0) / 60).toFixed(1)}h exemption`;
        const modLabel = isRelease
          ? `${req.modifiedStartTime || "--"}–${req.modifiedEndTime || "--"} WIB`
          : `${((req.modifiedExemptionMinutes || 0) / 60).toFixed(1)}h exemption`;

        return (
          <div
            key={req.id}
            className="rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50/80 via-white to-white p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10.5px] font-bold">
                  <Clock className="w-3 h-3" />
                  Modified by Manager
                </span>
                <span className="text-xs font-bold text-slate-900">
                  {isRelease ? "Schedule Release" : "Working Hour Exemption"}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Original: <span className="line-through text-slate-400">{origLabel}</span> → Proposed:{" "}
                <strong className="text-[#007A74]">{modLabel}</strong>
                {req.reviewNotes ? ` · Note: "${req.reviewNotes}"` : ""}
              </p>
              {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyId === req.id}
                onClick={() => handleRespond(req.id, "DECLINE")}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
                Decline
              </button>
              <button
                type="button"
                disabled={busyId === req.id}
                onClick={() => handleRespond(req.id, "ACCEPT")}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {busyId === req.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                Accept &amp; Apply
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
