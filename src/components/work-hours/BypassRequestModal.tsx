"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileUp, Loader2, ShieldAlert, X } from "lucide-react";
import { useWorkHours, formatDurationHMS } from "@/context/WorkHoursContext";
import { workHoursService } from "@/services/workHoursService";
import { CustomTimePicker } from "@/components/ui/CustomTimePicker";

interface BypassRequestModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: "SCHEDULE_RELEASE" | "WORK_HOUR_EXEMPTION";
  triggeredByLogout?: boolean;
}

function parseMinutes(hhmm: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function formatMinutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, totalMinutes);
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export const BypassRequestModal: React.FC<BypassRequestModalProps> = ({
  open,
  onClose,
  initialTab = "SCHEDULE_RELEASE",
  triggeredByLogout = false,
}) => {
  const { liveRemainingWorkSeconds, refreshStatus } = useWorkHours();

  const [tab, setTab] = useState<"SCHEDULE_RELEASE" | "WORK_HOUR_EXEMPTION">(initialTab);
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime] = useState("15:00");
  const [reason, setReason] = useState("");
  const [proofUrl, setProofUrl] = useState<string>("");
  const [proofName, setProofName] = useState<string>("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const remainingWorkMinutes = Math.ceil(liveRemainingWorkSeconds / 60);
  const roundedExemptionMinutes = Math.max(5, Math.round(remainingWorkMinutes / 5) * 5);

  const releaseProjection = useMemo(() => {
    const startMins = parseMinutes(startTime);
    const endMins = parseMinutes(endTime);
    if (startMins === null || endMins === null) {
      return { valid: false, exceedsMidnight: false, message: "Select valid release times.", finishHHMM: "--:--" };
    }
    if (endMins <= startMins) {
      return { valid: false, exceedsMidnight: false, message: "Return time must be later than start time.", finishHHMM: "--:--" };
    }
    const projectedFinishMins = endMins + remainingWorkMinutes;
    const exceedsMidnight = projectedFinishMins > 24 * 60;
    const displayFinish = exceedsMidnight
      ? `${formatMinutesToHHMM(projectedFinishMins - 24 * 60)} (next day)`
      : formatMinutesToHHMM(projectedFinishMins);
    return {
      valid: !exceedsMidnight,
      exceedsMidnight,
      message: exceedsMidnight
        ? `Projected finish time (${displayFinish}) exceeds 24:00. Schedule Release cannot cross midnight.`
        : null,
      finishHHMM: displayFinish,
      gapMinutes: endMins - startMins,
    };
  }, [startTime, endTime, remainingWorkMinutes]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingProof(true);
    try {
      const res = await workHoursService.uploadBypassProof(file);
      setProofUrl(res.proofUrl);
      setProofName(file.name);
    } catch (err: any) {
      setError(err?.message || "Failed to upload proof file.");
    } finally {
      setUploadingProof(false);
    }
  };

  const canSubmit =
    !submitting &&
    !uploadingProof &&
    reason.trim().length >= 5 &&
    (tab === "SCHEDULE_RELEASE" ? releaseProjection.valid : Boolean(proofUrl));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await workHoursService.submitBypassRequest({
        type: tab,
        ...(tab === "SCHEDULE_RELEASE"
          ? { startTime, endTime }
          : { exemptionMinutes: roundedExemptionMinutes }),
        reason: reason.trim(),
        proofUrl: proofUrl || undefined,
      });
      setSuccessMsg(
        tab === "SCHEDULE_RELEASE"
          ? "Schedule Release request submitted for approval."
          : "Working Hour Exemption request submitted for approval."
      );
      await refreshStatus();
      setTimeout(() => {
        setSuccessMsg(null);
        setReason("");
        setProofUrl("");
        setProofName("");
        onClose();
      }, 900);
    } catch (err: any) {
      setError(err?.message || "Failed to submit request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-teal-50/80 via-white to-white flex items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {triggeredByLogout ? "Work Hours Active — Request Bypass" : "Request Schedule Release / Exemption"}
            </h2>
            <p className="text-[11.5px] text-slate-500 mt-0.5">
              {triggeredByLogout
                ? "You have remaining work hours today. Submit a Schedule Release or Working Hour Exemption to step away."
                : "Request a temporary pause (Schedule Release) or emergency release for remaining hours (Exemption)."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose()}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Option Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100/90 border border-slate-200/80">
            <button
              type="button"
              onClick={() => {
                setTab("SCHEDULE_RELEASE");
                setError(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                tab === "SCHEDULE_RELEASE"
                  ? "bg-white text-[#007A74] shadow-2xs ring-1 ring-teal-200/80"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Schedule Release
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("WORK_HOUR_EXEMPTION");
                setError(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                tab === "WORK_HOUR_EXEMPTION"
                  ? "bg-white text-[#007A74] shadow-2xs ring-1 ring-teal-200/80"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Working Hour Exemption
            </button>
          </div>

          {tab === "SCHEDULE_RELEASE" ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Release Start (WIB)
                  </label>
                  <CustomTimePicker value={startTime} onChange={setStartTime} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Return Time (WIB)
                  </label>
                  <CustomTimePicker value={endTime} onChange={setEndTime} />
                </div>
              </div>

              {/* Automatic 24:00 Cutoff Calculation Preview */}
              <div
                className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                  releaseProjection.exceedsMidnight
                    ? "bg-rose-50/80 border-rose-200 text-rose-800"
                    : "bg-teal-50/50 border-teal-200/80 text-slate-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Remaining work today</span>
                  <span className="font-semibold tabular-nums text-slate-900">
                    {formatDurationHMS(liveRemainingWorkSeconds)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Projected finish time</span>
                  <span
                    className={`font-bold tabular-nums ${
                      releaseProjection.exceedsMidnight ? "text-rose-700" : "text-[#007A74]"
                    }`}
                  >
                    {releaseProjection.finishHHMM} WIB
                  </span>
                </div>
                {releaseProjection.message && (
                  <p className="text-[11px] font-semibold text-rose-700 flex items-start gap-1.5 pt-1 border-t border-rose-200/70">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{releaseProjection.message}</span>
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-amber-900 inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  Remaining Work Hours
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatDurationHMS(liveRemainingWorkSeconds)}
                </span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                Exemption releases you from your remaining{" "}
                <strong>{(roundedExemptionMinutes / 60).toFixed(1)} hours</strong> today (rounded to
                nearest 5 min). Proof attachment is required for executive/supervisor review.
              </p>
            </div>
          )}

          {/* Reason */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={2}
              required
              minLength={5}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                tab === "SCHEDULE_RELEASE"
                  ? "e.g., No client appointments available during this window..."
                  : "e.g., Urgent family emergency..."
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#00A896] focus:outline-none resize-none"
            />
          </div>

          {/* Proof Upload */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Supporting Proof{" "}
              {tab === "WORK_HOUR_EXEMPTION" ? (
                <span className="text-rose-500">* (Required — Image/PDF, max 5MB)</span>
              ) : (
                <span className="text-slate-400 font-normal">(Optional — Image/PDF, max 5MB)</span>
              )}
            </label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                {uploadingProof ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00A896]" />
                ) : (
                  <FileUp className="w-3.5 h-3.5 text-[#00A896]" />
                )}
                <span>{uploadingProof ? "Uploading..." : proofUrl ? "Replace File" : "Upload Proof"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              {proofName && (
                <span className="text-xs text-emerald-700 font-medium truncate inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[220px]">{proofName}</span>
                </span>
              )}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 font-medium">
              {successMsg}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00A896] hover:bg-[#008f80] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clock className="w-3.5 h-3.5" />}
              <span>
                {tab === "SCHEDULE_RELEASE" ? "Submit Schedule Release" : "Submit Exemption"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
