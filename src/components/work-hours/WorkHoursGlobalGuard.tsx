"use client";

import React, { useState } from 'react';
import { Coffee, Clock, AlertTriangle, Lock, Send, RefreshCw, LogOut, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useWorkHours, formatDurationHMS, computeAutoEndTime } from '@/context/WorkHoursContext';
import { workHoursService } from '@/services/workHoursService';

export const WorkHoursGlobalGuard: React.FC = () => {
  const { user, logout } = useAuth();
  const {
    status,
    busy,
    liveBreakSeconds,
    liveOverBreakSeconds,
    liveRemainingBreakSeconds,
    earlyLogoutModalOpen,
    setEarlyLogoutModalOpen,
    autoLoggingOut,
    refreshStatus,
    handleEndBreak,
  } = useWorkHours();

  const [plannedStart, setPlannedStart] = useState('09:00');
  const [submittingSchedule, setSubmittingSchedule] = useState(false);
  const [scheduleMsg, setScheduleMsg] = useState<string | null>(null);
  const [scheduleErr, setScheduleErr] = useState<string | null>(null);

  const [earlyReason, setEarlyReason] = useState('');
  const [submittingEarly, setSubmittingEarly] = useState(false);
  const [earlyErr, setEarlyErr] = useState<string | null>(null);
  const [earlySuccess, setEarlySuccess] = useState<string | null>(null);

  if (!user || !status) return null;

  // 0. AUTO-LOGOUT OVERLAY WHEN MANAGER APPROVES EARLY LOGOUT
  if (autoLoggingOut) {
    return (
      <div className="fixed inset-0 z-[130] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-sm w-full p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">Early Logout Approved</h2>
            <p className="text-xs text-gray-500 mt-1">
              Your manager has approved your early logout request and ended your work session. Signing you out automatically...
            </p>
          </div>
        </div>
      </div>
    );
  }

  const totalShiftMinutes = (status.policy.dailyWorkMinutes || 480) + (status.policy.dailyBreakMinutes || 60);
  const totalShiftHoursLabel = Number((totalShiftMinutes / 60).toFixed(1));
  const { endTime: computedEnd, cappedAtMidnight } = computeAutoEndTime(plannedStart, totalShiftMinutes);

  const handleSubmitTodaySchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingSchedule(true);
    setScheduleErr(null);
    setScheduleMsg(null);
    try {
      await workHoursService.submitSchedule({
        workDate: status.workDate,
        plannedStartTime: plannedStart,
        plannedEndTime: computedEnd,
      });
      setScheduleMsg('Schedule proposal submitted to your direct manager. Waiting for approval.');
      await refreshStatus();
    } catch (err: any) {
      setScheduleErr(err?.message || 'Failed to submit schedule proposal.');
    } finally {
      setSubmittingSchedule(false);
    }
  };

  const handleRequestEarlyLogout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (earlyReason.trim().length < 5) {
      setEarlyErr('Please provide a reason of at least 5 characters.');
      return;
    }
    setSubmittingEarly(true);
    setEarlyErr(null);
    setEarlySuccess(null);
    try {
      await workHoursService.requestEarlyLogout(earlyReason.trim());
      setEarlySuccess('Early logout request sent to your manager. You may log out once approved.');
      setEarlyReason('');
      await refreshStatus();
    } catch (err: any) {
      setEarlyErr(err?.message || 'Failed to submit request.');
    } finally {
      setSubmittingEarly(false);
    }
  };

  // 1. FULL-SCREEN SCHEDULE GATE OVERLAY
  if (!status.canAccessWorkspace) {
    const sch = status.todaySchedule;
    return (
      <div className="fixed inset-0 z-[120] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-md w-full overflow-hidden">
          <div className="px-6 py-5 bg-gradient-to-r from-[#00A896] to-teal-700 text-white">
            <div className="flex items-center gap-2.5">
              <Lock className="w-5 h-5" />
              <h2 className="text-base font-bold">Today&apos;s Work Schedule Not Approved</h2>
            </div>
            <p className="text-xs text-teal-50 mt-1">
              Date {status.workDate} (WIB) • Work timer has not started
            </p>
          </div>

          <div className="p-6 space-y-4">
            {sch ? (
              <div
                className={`rounded-xl p-3.5 border text-xs space-y-1 ${
                  sch.status === 'PENDING'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="font-bold flex items-center justify-between">
                  <span>
                    Schedule Status: {sch.status === 'PENDING' ? 'Pending Manager Approval' : 'Rejected'}
                  </span>
                  <span className="font-mono">
                    {sch.plannedStartTime} – {sch.plannedEndTime}
                  </span>
                </div>
                {sch.reviewNotes && <p className="text-[11px] opacity-90">Note: {sch.reviewNotes}</p>}
              </div>
            ) : (
              <div className="rounded-xl p-3.5 bg-gray-50 border border-gray-200 text-xs text-gray-700">
                {status.isAdminStaff
                  ? 'Admin work schedules are assigned by your SPV / C-Level according to contract hours. Please contact your manager to assign your schedule or grant bypass access for today.'
                  : 'You have not submitted a work schedule for today. Please submit your planned hours below for your direct manager to approve.'}
              </div>
            )}

            {!status.isAdminStaff && (
              <form onSubmit={handleSubmitTodaySchedule} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">Start Time (WIB)</label>
                    <input
                      type="time"
                      required
                      value={plannedStart}
                      onChange={(e) => setPlannedStart(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-900 focus:outline-none focus:border-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                      End Time (Auto +{totalShiftHoursLabel}h)
                    </label>
                    <input
                      type="time"
                      readOnly
                      disabled
                      value={computedEnd}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 bg-gray-100 text-xs font-semibold text-gray-600 cursor-not-allowed"
                    />
                  </div>
                </div>
                {cappedAtMidnight && (
                  <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    Exceeds 00:00 WIB daily cutoff — auto-capped at 23:59 WIB (subject to manager approval).
                  </p>
                )}
                {scheduleErr && <p className="text-xs text-rose-600 font-medium">{scheduleErr}</p>}
                {scheduleMsg && <p className="text-xs text-emerald-700 font-medium">{scheduleMsg}</p>}
                <button
                  type="submit"
                  disabled={submittingSchedule}
                  className="w-full h-10 rounded-xl bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>{submittingSchedule ? 'Submitting...' : sch ? 'Resubmit Today\'s Schedule' : 'Submit Today\'s Schedule'}</span>
                </button>
              </form>
            )}

            <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={refreshStatus}
                className="flex-1 h-9 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Check Approval Status</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  window.location.href = '/login';
                }}
                className="h-9 px-3.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. FULL-SCREEN BREAK LOCK OVERLAY
  if (status.activeBreak) {
    const isOverBreak = liveOverBreakSeconds > 0;
    return (
      <div className="fixed inset-0 z-[120] bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-md w-full p-7 text-center space-y-5">
          <div
            className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center ${
              isOverBreak ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
            }`}
          >
            {isOverBreak ? <AlertTriangle className="w-8 h-8" /> : <Coffee className="w-8 h-8" />}
          </div>

          <div>
            <h2 className="text-lg font-bold text-gray-900">On Break</h2>
            <p className="text-xs text-gray-500 mt-1">
              Workspace is temporarily locked and your work timer is paused until you click End Break.
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block">
              Total Break Time Today
            </span>
            <div className={`text-3xl font-mono font-extrabold ${isOverBreak ? 'text-rose-600' : 'text-gray-900'}`}>
              {formatDurationHMS(liveBreakSeconds)}
            </div>
            {isOverBreak ? (
              <p className="text-xs font-semibold text-rose-600">
                Exceeded {status.policy.dailyBreakMinutes} min limit (+{formatDurationHMS(liveOverBreakSeconds)} logged as over-break)
              </p>
            ) : (
              <p className="text-xs font-medium text-teal-700">
                Remaining daily break quota: {formatDurationHMS(liveRemainingBreakSeconds)}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleEndBreak}
            className="w-full h-11 rounded-xl bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
          >
            <Clock className="w-4 h-4" />
            <span>{busy ? 'Processing...' : 'End Break'}</span>
          </button>
        </div>
      </div>
    );
  }

  // 3. ADMIN EARLY LOGOUT REQUEST MODAL
  if (earlyLogoutModalOpen) {
    const req = status.earlyLogoutRequest;
    const isPending = req?.status === 'PENDING';
    const isApproved = req?.status === 'APPROVED';

    return (
      <div
        className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        onClick={() => setEarlyLogoutModalOpen(false)}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-md w-full overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Early Logout Request (Admin)</h3>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Admins cannot log out before scheduled end time without manager approval.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEarlyLogoutModalOpen(false)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="p-5 space-y-4">
            {isApproved ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-900 space-y-2">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Request Approved</span>
                </div>
                <p>Your manager has approved your early logout. You may now sign out.</p>
                <button
                  type="button"
                  onClick={async () => {
                    setEarlyLogoutModalOpen(false);
                    await logout();
                    window.location.href = '/login';
                  }}
                  className="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  Continue Log Out
                </button>
              </div>
            ) : isPending ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-2">
                <p className="font-bold">Waiting for Manager Approval</p>
                <p>Your reason: &ldquo;{req?.reason}&rdquo;</p>
                <p className="text-[11px] opacity-85">
                  Your work session remains active until your SPV / C-Level approves this request.
                </p>
                <button
                  type="button"
                  onClick={refreshStatus}
                  className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-800 font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Check Approval Status</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleRequestEarlyLogout} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Reason for Ending Session Early <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    value={earlyReason}
                    onChange={(e) => setEarlyReason(e.target.value)}
                    placeholder="Explain why you need to end your work session before scheduled hours..."
                    className="w-full h-24 rounded-xl border border-gray-300 p-3 text-xs text-gray-800 focus:outline-none focus:border-teal-500 resize-none"
                  />
                </div>
                {earlyErr && <p className="text-xs text-rose-600 font-medium">{earlyErr}</p>}
                {earlySuccess && <p className="text-xs text-emerald-700 font-medium">{earlySuccess}</p>}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEarlyLogoutModalOpen(false)}
                    className="px-3.5 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingEarly}
                    className="px-4 py-2 rounded-lg bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    {submittingEarly ? 'Submitting...' : 'Submit Request to Manager'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
};
