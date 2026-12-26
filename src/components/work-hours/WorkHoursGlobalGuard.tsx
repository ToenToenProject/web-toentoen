"use client";

import React, { useState } from 'react';
import { Coffee, Clock, AlertTriangle, Lock, Send, RefreshCw, LogOut, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useWorkHours, formatDurationHMS } from '@/context/WorkHoursContext';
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
    refreshStatus,
    handleEndBreak,
  } = useWorkHours();

  const [plannedStart, setPlannedStart] = useState('09:00');
  const [plannedEnd, setPlannedEnd] = useState('18:00');
  const [submittingSchedule, setSubmittingSchedule] = useState(false);
  const [scheduleMsg, setScheduleMsg] = useState<string | null>(null);
  const [scheduleErr, setScheduleErr] = useState<string | null>(null);

  const [earlyReason, setEarlyReason] = useState('');
  const [submittingEarly, setSubmittingEarly] = useState(false);
  const [earlyErr, setEarlyErr] = useState<string | null>(null);
  const [earlySuccess, setEarlySuccess] = useState<string | null>(null);

  if (!user || !status) return null;

  const handleSubmitTodaySchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingSchedule(true);
    setScheduleErr(null);
    setScheduleMsg(null);
    try {
      await workHoursService.submitSchedule({
        workDate: status.workDate,
        plannedStartTime: plannedStart,
        plannedEndTime: plannedEnd,
      });
      setScheduleMsg('Pengajuan jadwal berhasil dikirim ke atasan langsung. Menunggu persetujuan.');
      await refreshStatus();
    } catch (err: any) {
      setScheduleErr(err?.message || 'Gagal mengirim pengajuan jadwal.');
    } finally {
      setSubmittingSchedule(false);
    }
  };

  const handleRequestEarlyLogout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (earlyReason.trim().length < 5) {
      setEarlyErr('Alasan penghentian sesi minimal 5 karakter.');
      return;
    }
    setSubmittingEarly(true);
    setEarlyErr(null);
    setEarlySuccess(null);
    try {
      await workHoursService.requestEarlyLogout(earlyReason.trim());
      setEarlySuccess('Pengajuan logout lebih awal telah dikirim ke atasan. Anda dapat logout setelah disetujui.');
      setEarlyReason('');
      await refreshStatus();
    } catch (err: any) {
      setEarlyErr(err?.message || 'Gagal mengirim pengajuan.');
    } finally {
      setSubmittingEarly(false);
    }
  };

  // 1. FULL-SCREEN SCHEDULE GATE OVERLAY (Blocks workspace until today's schedule is approved or bypassed)
  if (!status.canAccessWorkspace) {
    const sch = status.todaySchedule;
    return (
      <div className="fixed inset-0 z-[120] bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-md w-full overflow-hidden">
          <div className="px-6 py-5 bg-gradient-to-r from-[#00A896] to-teal-700 text-white">
            <div className="flex items-center gap-2.5">
              <Lock className="w-5 h-5" />
              <h2 className="text-base font-bold">Jadwal Kerja Hari Ini Belum Disetujui</h2>
            </div>
            <p className="text-xs text-teal-50 mt-1">
              Tanggal {status.workDate} (WIB) • Timer kerja belum dimulai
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
                    Status Jadwal: {sch.status === 'PENDING' ? 'Menunggu Persetujuan Atasan' : 'Ditolak'}
                  </span>
                  <span className="font-mono">
                    {sch.plannedStartTime} – {sch.plannedEndTime}
                  </span>
                </div>
                {sch.reviewNotes && <p className="text-[11px] opacity-90">Catatan: {sch.reviewNotes}</p>}
              </div>
            ) : (
              <div className="rounded-xl p-3.5 bg-gray-50 border border-gray-200 text-xs text-gray-700">
                {status.isAdminStaff
                  ? 'Jadwal kerja Admin ditetapkan oleh SPV / C-Level sesuai kontrak. Hubungi atasan Anda untuk menetapkan jadwal atau memberikan akses bypass hari ini.'
                  : 'Anda belum mengajukan jadwal kerja untuk hari ini. Silakan ajukan jadwal di bawah agar atasan langsung dapat menyetujuinya.'}
              </div>
            )}

            {!status.isAdminStaff && (
              <form onSubmit={handleSubmitTodaySchedule} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">Jam Mulai (WIB)</label>
                    <input
                      type="time"
                      required
                      value={plannedStart}
                      onChange={(e) => setPlannedStart(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-900 focus:outline-none focus:border-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">Jam Selesai (WIB)</label>
                    <input
                      type="time"
                      required
                      value={plannedEnd}
                      onChange={(e) => setPlannedEnd(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-900 focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>
                {scheduleErr && <p className="text-xs text-rose-600 font-medium">{scheduleErr}</p>}
                {scheduleMsg && <p className="text-xs text-emerald-700 font-medium">{scheduleMsg}</p>}
                <button
                  type="submit"
                  disabled={submittingSchedule}
                  className="w-full h-10 rounded-xl bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>{submittingSchedule ? 'Mengirim...' : sch ? 'Ajukan Ulang Jadwal Hari Ini' : 'Ajukan Jadwal Hari Ini'}</span>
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
                <span>Cek Status Approval</span>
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
                <span>Keluar</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. FULL-SCREEN BREAK LOCK OVERLAY (Blocks workspace until End Break is clicked)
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
            <h2 className="text-lg font-bold text-gray-900">Sedang Istirahat (Break)</h2>
            <p className="text-xs text-gray-500 mt-1">
              Halaman kerja dikunci sementara dan timer jam kerja dijeda hingga Anda menekan tombol Selesai Istirahat.
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-4 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block">
              Total Istirahat Hari Ini
            </span>
            <div className={`text-3xl font-mono font-extrabold ${isOverBreak ? 'text-rose-600' : 'text-gray-900'}`}>
              {formatDurationHMS(liveBreakSeconds)}
            </div>
            {isOverBreak ? (
              <p className="text-xs font-semibold text-rose-600">
                Melewati batas {status.policy.dailyBreakMinutes} menit (+{formatDurationHMS(liveOverBreakSeconds)} tercatat sebagai kelebihan istirahat)
              </p>
            ) : (
              <p className="text-xs font-medium text-teal-700">
                Sisa kuota istirahat hari ini: {formatDurationHMS(liveRemainingBreakSeconds)}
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
            <span>{busy ? 'Memproses...' : 'Selesai / End Break'}</span>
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
              <h3 className="text-sm font-bold text-gray-900">Pengajuan Penghentian Sesi (Admin)</h3>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Admin tidak dapat logout sebelum jam kerja selesai tanpa persetujuan atasan.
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
                  <span>Pengajuan Disetujui Atasan</span>
                </div>
                <p>Anda sekarang diperbolehkan keluar dari sesi kerja.</p>
                <button
                  type="button"
                  onClick={async () => {
                    setEarlyLogoutModalOpen(false);
                    await logout();
                    window.location.href = '/login';
                  }}
                  className="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  Lanjutkan Logout Sekarang
                </button>
              </div>
            ) : isPending ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-2">
                <p className="font-bold">Menunggu Persetujuan Atasan</p>
                <p>Alasan Anda: &ldquo;{req?.reason}&rdquo;</p>
                <p className="text-[11px] opacity-85">
                  Sesi kerja tetap aktif hingga atasan (SPV / C-Level) menyetujui pengajuan ini.
                </p>
                <button
                  type="button"
                  onClick={refreshStatus}
                  className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-800 font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Cek Status Approval</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleRequestEarlyLogout} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Alasan Menghentikan Sesi Lebih Awal <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    value={earlyReason}
                    onChange={(e) => setEarlyReason(e.target.value)}
                    placeholder="Jelaskan alasan kenapa perlu menghentikan sesi sebelum jam kerja selesai..."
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
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submittingEarly}
                    className="px-4 py-2 rounded-lg bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    {submittingEarly ? 'Mengirim...' : 'Kirim Pengajuan ke Atasan'}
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
