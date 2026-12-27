"use client";

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coffee,
  Settings,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useWorkHours, formatDurationHMS } from '@/context/WorkHoursContext';
import {
  workHoursService,
  type WorkApprovalItem,
  type WorkHourPolicy,
  type WorkScheduleItem,
} from '@/services/workHoursService';
import { OperationalTopBar } from '@/components/layout/OperationalTopBar';
import type { CmoRoleTab } from '@/components/cmo/CmoRoleSwitcher';

type TabKey = 'my' | 'history' | 'approvals' | 'recap' | 'policies';

function formatHoursMin(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${h}j ${m}m`;
}

function getTomorrowWib(): string {
  const d = new Date(Date.now() + 7 * 3600_000 + 86400_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function resolveWorkHoursActiveTab(fromParam: string | null, role?: string | null): CmoRoleTab {
  const from = String(fromParam || '').toLowerCase();
  if (from === 'coo' || from === 'cmo') return 'cmo';
  if (from === 'ceo') return 'ceo';
  if (from === 'sales') return 'sales';
  if (from === 'social-media') return 'social-media';
  if (from === 'admin' || from === 'admin-spv' || from === 'admin-staff') return 'admin';

  const r = String(role || '').toUpperCase();
  if (r === 'COO' || r === 'CMO' || r === 'C_LEVEL') return 'cmo';
  if (r === 'CEO') return 'ceo';
  if (r.includes('SALES')) return 'sales';
  if (r === 'CONTENT_CREATOR') return 'social-media';
  return 'admin';
}

function resolveBackHref(fromParam: string | null, role?: string | null): string {
  const from = String(fromParam || '').toLowerCase();
  if (from === 'coo') return '/coo';
  if (from === 'cmo') return '/cmo';
  if (from === 'ceo') return '/ceo';
  if (from === 'sales') return '/sales';
  if (from === 'social-media') return '/social-media';
  if (from === 'admin-spv') return '/admin/supervisor';
  if (from === 'admin-staff') return '/admin/staff';

  const r = String(role || '').toUpperCase();
  if (r === 'COO' || r === 'C_LEVEL') return '/coo';
  if (r === 'CMO') return '/cmo';
  if (r === 'CEO') return '/ceo';
  if (r === 'SALES_SPV' || r === 'SALES_MARKETING_SPV') return '/sales/supervisor';
  if (r === 'SALES') return '/sales/staff';
  if (r === 'CONTENT_CREATOR') return '/social-media';
  if (r === 'ADMIN_SPV' || r === 'SUPERVISOR_ADMIN') return '/admin/supervisor';
  return '/admin/staff';
}

function WorkHoursPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromParam = searchParams.get('from');
  const { user, logout } = useAuth();
  const activeTab = resolveWorkHoursActiveTab(fromParam, user?.role);
  const backHref = resolveBackHref(fromParam, user?.role);
  const {
    status,
    busy,
    liveWorkSeconds,
    liveBreakSeconds,
    liveOverBreakSeconds,
    liveRemainingBreakSeconds,
    refreshStatus,
    handleStartBreak,
    handleEndBreak,
  } = useWorkHours();

  const [tab, setTab] = useState<TabKey>('my');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // My Schedule form
  const [schDate, setSchDate] = useState(getTomorrowWib());
  const [schStart, setSchStart] = useState('09:00');
  const [schEnd, setSchEnd] = useState('18:00');
  const [schReason, setSchReason] = useState('');
  const [submittingSch, setSubmittingSch] = useState(false);

  // History
  const [history, setHistory] = useState<{ schedules: WorkScheduleItem[]; sessions: any[]; approvals: WorkApprovalItem[] }>({
    schedules: [],
    sessions: [],
    approvals: [],
  });

  // Approvals queue
  const [queue, setQueue] = useState<{
    pendingSchedules: WorkScheduleItem[];
    pendingEarlyLogouts: WorkApprovalItem[];
    pendingOvertimes: WorkApprovalItem[];
    forgotLogoutSessions: any[];
    manageableStaff: Array<{ id: string; workerId: string; name: string; role: string; jobTitle?: string | null }>;
  }>({
    pendingSchedules: [],
    pendingEarlyLogouts: [],
    pendingOvertimes: [],
    forgotLogoutSessions: [],
    manageableStaff: [],
  });
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [correctionTimes, setCorrectionTimes] = useState<Record<string, string>>({});
  const [assignUserId, setAssignUserId] = useState('');
  const [assignDate, setAssignDate] = useState(() => status?.workDate || getTomorrowWib());
  const [assignStart, setAssignStart] = useState('09:00');
  const [assignEnd, setAssignEnd] = useState('18:00');
  const [assignNotes, setAssignNotes] = useState('');

  // Recap
  const [recapStart, setRecapStart] = useState('');
  const [recapEnd, setRecapEnd] = useState('');
  const [recapRows, setRecapRows] = useState<any[]>([]);

  // Policies (C-Level only)
  const [policies, setPolicies] = useState<WorkHourPolicy[]>([]);

  const isCLevel = Boolean(status?.isCLevel);
  const isCeo = Boolean(status?.isCeo);
  const isSupervisor = Boolean(status?.isSupervisor || status?.isCLevel);

  const flash = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadHistory = useCallback(async () => {
    try {
      const data = await workHoursService.getMyHistory(30);
      setHistory(data);
    } catch {}
  }, []);

  const loadApprovals = useCallback(async () => {
    if (!isSupervisor) return;
    try {
      const data = await workHoursService.getApprovalsQueue();
      setQueue(data);
      if (!assignUserId && data.manageableStaff.length > 0) {
        setAssignUserId(data.manageableStaff[0].id);
      }
    } catch {}
  }, [isSupervisor, assignUserId]);

  const loadRecap = useCallback(async () => {
    if (!isSupervisor) return;
    try {
      const data = await workHoursService.getTeamRecap(recapStart || undefined, recapEnd || undefined);
      setRecapStart(data.startDate);
      setRecapEnd(data.endDate);
      setRecapRows(data.rows || []);
    } catch {}
  }, [isSupervisor, recapStart, recapEnd]);

  const loadPolicies = useCallback(async () => {
    if (!isCLevel) return;
    try {
      const data = await workHoursService.getPolicies();
      setPolicies(data);
    } catch {}
  }, [isCLevel]);

  useEffect(() => {
    if (!status) return;
    setAssignDate((prev) => prev || status.workDate);
    if (tab === 'history') loadHistory();
    if (tab === 'approvals') loadApprovals();
    if (tab === 'recap') loadRecap();
    if (tab === 'policies') loadPolicies();
  }, [tab, status?.workDate, loadHistory, loadApprovals, loadRecap, loadPolicies]);

  const handleSubmitSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingSch(true);
    try {
      await workHoursService.submitSchedule({
        workDate: schDate,
        plannedStartTime: schStart,
        plannedEndTime: schEnd,
        isChangeRequest: schDate === status?.workDate,
        changeReason: schReason.trim() || undefined,
      });
      flash('ok', `Pengajuan jadwal untuk ${schDate} berhasil dikirim ke atasan.`);
      setSchReason('');
      await Promise.all([refreshStatus(), loadHistory()]);
    } catch (err: any) {
      flash('err', err?.message || 'Gagal mengajukan jadwal.');
    } finally {
      setSubmittingSch(false);
    }
  };

  const handleReviewSchedule = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await workHoursService.reviewSchedule(id, decision, reviewNotes[id]);
      flash('ok', `Jadwal berhasil ${decision === 'APPROVED' ? 'disetujui' : 'ditolak'}.`);
      await loadApprovals();
    } catch (err: any) {
      flash('err', err?.message || 'Gagal memproses jadwal.');
    }
  };

  const handleReviewApproval = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await workHoursService.reviewApproval(id, decision, reviewNotes[id]);
      flash('ok', `Pengajuan berhasil ${decision === 'APPROVED' ? 'disetujui' : 'ditolak'}.`);
      await loadApprovals();
    } catch (err: any) {
      flash('err', err?.message || 'Gagal memproses pengajuan.');
    }
  };

  const handleCorrectForgotLogout = async (sessionId: string) => {
    const t = correctionTimes[sessionId] || '18:00';
    try {
      await workHoursService.correctForgotLogout(sessionId, t, reviewNotes[sessionId] || 'Dikoreksi oleh atasan');
      flash('ok', 'Jam selesai kerja berhasil dikoreksi.');
      await loadApprovals();
    } catch (err: any) {
      flash('err', err?.message || 'Gagal mengoreksi sesi.');
    }
  };

  const handleAssignSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignUserId) return;
    try {
      await workHoursService.assignSchedule({
        targetUserId: assignUserId,
        workDate: assignDate,
        plannedStartTime: assignStart,
        plannedEndTime: assignEnd,
        notes: assignNotes,
      });
      flash('ok', 'Jadwal kerja staff berhasil ditetapkan.');
      setAssignNotes('');
      await loadApprovals();
    } catch (err: any) {
      flash('err', err?.message || 'Gagal menetapkan jadwal.');
    }
  };

  const handleGrantBypass = async () => {
    if (!assignUserId) return;
    try {
      await workHoursService.grantBypass({
        targetUserId: assignUserId,
        workDate: status?.workDate,
        notes: assignNotes || 'Akses bypass C-Level',
      });
      flash('ok', 'Akses bypass login hari ini berhasil diberikan.');
      await loadApprovals();
    } catch (err: any) {
      flash('err', err?.message || 'Gagal memberikan akses bypass.');
    }
  };

  const handleSavePolicy = async (p: WorkHourPolicy) => {
    try {
      await workHoursService.updatePolicy(p.roleKey, {
        dailyWorkMinutes: p.dailyWorkMinutes,
        dailyBreakMinutes: p.dailyBreakMinutes,
        weeklyWorkMinutes: p.weeklyWorkMinutes,
        requiresScheduleApproval: p.requiresScheduleApproval,
        requireLogoutApprovalIfEarly: p.requireLogoutApprovalIfEarly,
      });
      flash('ok', `Standar jam kerja ${p.label} berhasil disimpan.`);
      await Promise.all([loadPolicies(), refreshStatus()]);
    } catch (err: any) {
      flash('err', err?.message || 'Gagal menyimpan pengaturan.');
    }
  };

  const pendingBadgeCount =
    queue.pendingSchedules.length +
    queue.pendingEarlyLogouts.length +
    queue.pendingOvertimes.length +
    queue.forgotLogoutSessions.length;

  return (
    <div className="min-h-screen bg-[#F8FAFB] pb-16">
      <OperationalTopBar
        name={user?.name || 'Staff'}
        role={user?.role || ''}
        avatarUrl={(user as any)?.avatar_url}
        activeTab={activeTab}
        onLogout={async () => {
          await logout();
          router.push('/login');
        }}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push(backHref)}
              className="w-9 h-9 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 flex items-center justify-center text-gray-600 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Jam Kerja &amp; Absensi Internal</h1>
              <p className="text-xs text-gray-500">
                Pelacakan sesi login–logout, istirahat terbagi, pengajuan jadwal, overtime, &amp; rekap tim.
              </p>
            </div>
          </div>

          {status && (
            <div className="flex items-center gap-2">
              {status.activeBreak ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleEndBreak}
                  className="h-9 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Coffee className="w-4 h-4" />
                  <span>Selesai / End Break</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || !status.canStartBreak || liveRemainingBreakSeconds <= 0}
                  onClick={handleStartBreak}
                  className="h-9 px-4 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 disabled:opacity-45 disabled:cursor-not-allowed text-amber-900 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Coffee className="w-4 h-4" />
                  <span>Istirahat / Break</span>
                </button>
              )}
            </div>
          )}
        </div>

        {feedback && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-semibold border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
          {[
            { key: 'my' as const, label: 'Jam Kerja & Jadwal', icon: Clock, show: true },
            { key: 'history' as const, label: 'Riwayat Saya', icon: CalendarClock, show: true },
            {
              key: 'approvals' as const,
              label: `Persetujuan Atasan${pendingBadgeCount > 0 ? ` (${pendingBadgeCount})` : ''}`,
              icon: ShieldAlert,
              show: isSupervisor,
            },
            { key: 'recap' as const, label: isCeo ? 'Rekap Seluruh Tim (CEO)' : 'Rekap Tim', icon: Users, show: isSupervisor },
            { key: 'policies' as const, label: 'Standar Jam Kerja (C-Level)', icon: Settings, show: isCLevel },
          ]
            .filter((t) => t.show)
            .map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    tab === t.key
                      ? 'bg-[#00A896] text-white shadow-2xs'
                      : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
        </div>

        {/* TAB 1: MY WORK HOURS & SCHEDULE */}
        {tab === 'my' && status && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-1">
                <span className="text-[11px] font-bold uppercase text-gray-400">Jam Kerja Hari Ini</span>
                <div className="text-2xl font-mono font-extrabold text-gray-900">
                  {formatDurationHMS(liveWorkSeconds)}
                </div>
                <p className="text-xs text-teal-700 font-medium">
                  Target: {Math.round(status.dailyTargetSeconds / 3600)} jam • {status.todaySessionCount} sesi
                </p>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-1">
                <span className="text-[11px] font-bold uppercase text-gray-400">Akumulasi Mingguan</span>
                <div className="text-2xl font-mono font-extrabold text-gray-900">
                  {formatHoursMin(status.weeklyNetWorkSeconds)}
                </div>
                <p className="text-xs text-gray-500">
                  Target mingguan: {Math.round(status.weeklyTargetSeconds / 3600)} jam
                </p>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-1">
                <span className="text-[11px] font-bold uppercase text-gray-400">Istirahat Hari Ini</span>
                <div
                  className={`text-2xl font-mono font-extrabold ${
                    liveOverBreakSeconds > 0 ? 'text-rose-600' : 'text-gray-900'
                  }`}
                >
                  {formatDurationHMS(liveBreakSeconds)}
                </div>
                <p className="text-xs text-gray-500">
                  {liveOverBreakSeconds > 0
                    ? `Kelebihan +${formatDurationHMS(liveOverBreakSeconds)}`
                    : `Sisa kuota: ${formatDurationHMS(liveRemainingBreakSeconds)}`}
                </p>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-1">
                <span className="text-[11px] font-bold uppercase text-gray-400">Jadwal Hari Ini</span>
                <div className="text-lg font-bold text-gray-900">
                  {status.todaySchedule
                    ? `${status.todaySchedule.plannedStartTime} – ${status.todaySchedule.plannedEndTime}`
                    : status.isCLevel
                      ? 'Fleksibel (C-Level)'
                      : 'Belum Ada'}
                </div>
                <p className="text-xs text-teal-700 font-medium">
                  {status.todaySchedule?.bypassGranted
                    ? 'Akses Bypass C-Level'
                    : status.todaySchedule?.status
                      ? `${status.todaySchedule.status}${status.isCLevel ? ' (Otomatis)' : ''}`
                      : status.isCLevel
                        ? `Rekap ${status.user.role === 'C_LEVEL' ? 'C-Level' : status.user.role} (Tanpa Approval)`
                        : '-'}
                </p>
              </div>
            </div>

            {/* Schedule Proposal / Same-Day Change Form */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  {status.isAdminStaff
                    ? 'Ajukan Perubahan Jadwal Kerja (Hari-H / Mendatang)'
                    : 'Pengajuan Jadwal Kerja (H-1 atau Perubahan Hari-H)'}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {status.isCLevel
                    ? 'Untuk C-Level (COO/CMO/CTO/CEO), pengajuan jadwal otomatis disetujui & tercatat di rekap pribadi Anda (dapat dilihat oleh CEO).'
                    : 'Jadwal fleksibel dapat dimulai jam berapa pun dalam rentang 1 hari (00:00–23:59 WIB) dan memerlukan persetujuan atasan langsung.'}
                </p>
              </div>

              <form onSubmit={handleSubmitSchedule} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={schDate}
                    onChange={(e) => setSchDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Jam Mulai (WIB)</label>
                  <input
                    type="time"
                    required
                    value={schStart}
                    onChange={(e) => setSchStart(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Jam Selesai (WIB)</label>
                  <input
                    type="time"
                    required
                    value={schEnd}
                    onChange={(e) => setSchEnd(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-900"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    disabled={submittingSch}
                    className="w-full h-9 rounded-lg bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    {submittingSch ? 'Mengirim...' : 'Kirim Pengajuan Jadwal'}
                  </button>
                </div>
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    value={schReason}
                    onChange={(e) => setSchReason(e.target.value)}
                    placeholder="Catatan / alasan perubahan jam kerja (opsional)..."
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs text-gray-800"
                  />
                </div>
              </form>
            </div>
          </div>
        )}

        {/* TAB 2: MY HISTORY */}
        {tab === 'history' && (
          <div className="space-y-4">
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 font-bold text-sm text-gray-900">
                Riwayat Sesi Kerja Saya
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Tanggal</th>
                      <th className="px-4 py-2.5">Login</th>
                      <th className="px-4 py-2.5">Logout</th>
                      <th className="px-4 py-2.5">Durasi Kerja</th>
                      <th className="px-4 py-2.5">Istirahat</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {history.sessions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                          Belum ada riwayat sesi kerja.
                        </td>
                      </tr>
                    ) : (
                      history.sessions.map((s) => (
                        <tr key={s.id}>
                          <td className="px-4 py-2.5 font-mono font-semibold">{s.workDate}</td>
                          <td className="px-4 py-2.5">
                            {new Date(s.loginAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-4 py-2.5">
                            {s.logoutAt
                              ? new Date(s.logoutAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                              : 'Aktif'}
                          </td>
                          <td className="px-4 py-2.5 font-semibold">{formatHoursMin(s.netWorkSeconds)}</td>
                          <td className="px-4 py-2.5">
                            {formatHoursMin(s.totalBreakSeconds)}
                            {s.overBreakSeconds > 0 && (
                              <span className="ml-1.5 text-rose-600 font-bold">
                                (+{Math.ceil(s.overBreakSeconds / 60)}m lebih)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                s.forgotLogout
                                  ? 'bg-rose-100 text-rose-700'
                                  : s.status === 'ACTIVE'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-gray-100 text-gray-700'
                              }`}
                            >
                              {s.forgotLogout ? 'Lupa Logout (Auto 00:00)' : s.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 font-bold text-sm text-gray-900">
                Riwayat Overtime &amp; Pengajuan Saya
              </div>
              <div className="p-4 space-y-2 text-xs">
                {history.approvals.length === 0 ? (
                  <p className="text-gray-400 text-center py-4">Belum ada catatan overtime atau pengajuan.</p>
                ) : (
                  history.approvals.map((a) => (
                    <div key={a.id} className="border border-gray-200 rounded-lg p-3 flex flex-wrap justify-between gap-2">
                      <div>
                        <span className="font-bold text-gray-900">
                          {a.type === 'EARLY_LOGOUT' ? 'Pengajuan Logout Lebih Awal' : `Kelebihan Jam Kerja (${a.excessMinutes} menit)`}
                        </span>
                        <span className="ml-2 text-gray-400 font-mono">{a.workDate}</span>
                        {a.reason && <p className="text-gray-600 mt-0.5">Alasan: {a.reason}</p>}
                        {a.reviewNotes && <p className="text-teal-700 mt-0.5">Catatan Atasan: {a.reviewNotes}</p>}
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold self-start ${
                          a.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : a.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {a.classification === 'OVERTIME'
                          ? 'Overtime (Approved)'
                          : a.classification === 'EXCESS_WORK_HOURS'
                            ? 'Kelebihan Jam Kerja'
                            : a.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SUPERVISOR / C-LEVEL APPROVALS */}
        {tab === 'approvals' && isSupervisor && (
          <div className="space-y-5">
            {/* Assign Contract Schedule (Admin) & C-Level Login Bypass */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Tetapkan Jadwal Kerja Staff (Kontrak Admin) {isCLevel ? '& Akses Bypass Login' : ''}
              </h3>
              <form onSubmit={handleAssignSchedule} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Pilih Staff</label>
                  <select
                    value={assignUserId}
                    onChange={(e) => setAssignUserId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs text-gray-900 bg-white"
                  >
                    {queue.manageableStaff.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={assignDate}
                    onChange={(e) => setAssignDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Mulai</label>
                  <input
                    type="time"
                    value={assignStart}
                    onChange={(e) => setAssignStart(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Selesai</label>
                  <input
                    type="time"
                    value={assignEnd}
                    onChange={(e) => setAssignEnd(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    value={assignNotes}
                    onChange={(e) => setAssignNotes(e.target.value)}
                    placeholder="Catatan jadwal / alasan bypass..."
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 h-9 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-bold cursor-pointer"
                  >
                    Tetapkan Jadwal
                  </button>
                  {isCLevel && (
                    <button
                      type="button"
                      onClick={handleGrantBypass}
                      className="h-9 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Bypass Hari Ini
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Pending Schedule Proposals */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Pengajuan Jadwal Kerja ({queue.pendingSchedules.length})
              </h3>
              {queue.pendingSchedules.length === 0 ? (
                <p className="text-xs text-gray-400">Tidak ada pengajuan jadwal menunggu persetujuan.</p>
              ) : (
                queue.pendingSchedules.map((sc) => (
                  <div key={sc.id} className="border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-gray-900">
                        {sc.user?.name} <span className="font-normal text-gray-500">({sc.user?.role})</span>
                      </p>
                      <p className="text-teal-700 font-semibold mt-0.5">
                        {sc.workDate} • {sc.plannedStartTime} – {sc.plannedEndTime} WIB
                        {sc.isChangeRequest ? ' (Perubahan Jadwal)' : ''}
                      </p>
                      {sc.changeReason && <p className="text-gray-600 mt-0.5">Alasan: {sc.changeReason}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Catatan (opsional)"
                        value={reviewNotes[sc.id] || ''}
                        onChange={(e) => setReviewNotes((prev) => ({ ...prev, [sc.id]: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs w-44"
                      />
                      <button
                        type="button"
                        onClick={() => handleReviewSchedule(sc.id, 'APPROVED')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewSchedule(sc.id, 'REJECTED')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Pending Admin Early Logout */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Pengajuan Logout Lebih Awal Admin ({queue.pendingEarlyLogouts.length})
              </h3>
              {queue.pendingEarlyLogouts.length === 0 ? (
                <p className="text-xs text-gray-400">Tidak ada pengajuan early logout.</p>
              ) : (
                queue.pendingEarlyLogouts.map((req) => (
                  <div key={req.id} className="border border-amber-200 bg-amber-50/40 rounded-xl p-3.5 flex flex-col sm:flex-row justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-gray-900">{req.user?.name} ({req.workDate})</p>
                      <p className="text-gray-700 mt-0.5">Alasan: &ldquo;{req.reason}&rdquo;</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Catatan atasan"
                        value={reviewNotes[req.id] || ''}
                        onChange={(e) => setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-xs w-44"
                      />
                      <button
                        type="button"
                        onClick={() => handleReviewApproval(req.id, 'APPROVED')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                      >
                        Approve &amp; Akhiri Sesi
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewApproval(req.id, 'REJECTED')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Pending Overtime / Excess Work Hours */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Review Overtime vs Kelebihan Jam Kerja ({queue.pendingOvertimes.length})
              </h3>
              {queue.pendingOvertimes.length === 0 ? (
                <p className="text-xs text-gray-400">Tidak ada pengajuan overtime menunggu review.</p>
              ) : (
                queue.pendingOvertimes.map((req) => (
                  <div key={req.id} className="border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <p className="font-bold text-gray-900">
                        {req.user?.name} ({req.user?.role}) • <span className="text-teal-700">+{req.excessMinutes} menit</span>
                      </p>
                      <p className="text-gray-500">Tanggal: {req.workDate}</p>
                      {req.salesDailyGoalsMet === false && (
                        <span className="inline-block px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold text-[10px]">
                          Target Harian Sales Belum Tercapai → Tidak Eligible Overtime
                        </span>
                      )}
                      {req.salesDailyGoalsMet === true && (
                        <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                          Target Harian Sales Tercapai
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Catatan follow up"
                        value={reviewNotes[req.id] || ''}
                        onChange={(e) => setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs w-44"
                      />
                      <button
                        type="button"
                        disabled={req.salesDailyGoalsMet === false}
                        onClick={() => handleReviewApproval(req.id, 'APPROVED')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold cursor-pointer"
                      >
                        Approve (Overtime)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewApproval(req.id, 'REJECTED')}
                        className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-900 text-white font-bold cursor-pointer"
                      >
                        Reject (Kelebihan Jam Kerja)
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Forgot Logout Sessions needing correction */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Laporan Lupa Logout — Auto-Logout 00:00 WIB ({queue.forgotLogoutSessions.length})
              </h3>
              {queue.forgotLogoutSessions.length === 0 ? (
                <p className="text-xs text-gray-400">Tidak ada kasus lupa logout yang belum dikoreksi.</p>
              ) : (
                queue.forgotLogoutSessions.map((s) => (
                  <div key={s.id} className="border border-rose-200 bg-rose-50/40 rounded-xl p-3.5 flex flex-col sm:flex-row justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-gray-900">{s.user?.name} ({s.workDate})</p>
                      <p className="text-gray-600">
                        Login: {new Date(s.loginAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} • Tercatat sampai 00:00 ({formatHoursMin(s.netWorkSeconds)})
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="time"
                        value={correctionTimes[s.id] || '18:00'}
                        onChange={(e) => setCorrectionTimes((prev) => ({ ...prev, [s.id]: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Catatan koreksi"
                        value={reviewNotes[s.id] || ''}
                        onChange={(e) => setReviewNotes((prev) => ({ ...prev, [s.id]: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-xs w-40"
                      />
                      <button
                        type="button"
                        onClick={() => handleCorrectForgotLogout(s.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white font-bold cursor-pointer"
                      >
                        Koreksi Jam Logout
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: TEAM / CEO RECAP */}
        {tab === 'recap' && isSupervisor && (
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  {isCeo ? 'Rekap Jam Kerja Seluruh Tim & C-Level (CEO)' : 'Rekap Jam Kerja Tim & Pribadi'}
                </h3>
                <p className="text-[11px] text-gray-500">
                  {isCeo
                    ? 'Pantau total jam kerja, kelebihan istirahat, lupa logout, & overtime seluruh divisi dan C-Level.'
                    : 'Pantau total jam kerja tim di bawah wewenang Anda beserta rekap pribadi Anda.'}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <input
                  type="date"
                  value={recapStart}
                  onChange={(e) => setRecapStart(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-300"
                />
                <span>–</span>
                <input
                  type="date"
                  value={recapEnd}
                  onChange={(e) => setRecapEnd(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-300"
                />
                <button
                  type="button"
                  onClick={loadRecap}
                  className="px-3 py-1.5 rounded-lg bg-[#00A896] text-white font-bold cursor-pointer"
                >
                  Filter
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-2.5">Nama / Jabatan</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Total Kerja</th>
                    <th className="px-4 py-2.5">Istirahat / Lebih</th>
                    <th className="px-4 py-2.5">Overtime</th>
                    <th className="px-4 py-2.5">Kelebihan Jam</th>
                    <th className="px-4 py-2.5">Lupa Logout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {recapRows.map((r) => (
                    <tr key={r.user.id}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-gray-900">{r.user.name}</div>
                        <div className="text-[11px] text-gray-500">{r.user.jobTitle || r.user.role}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.onBreakNow
                              ? 'bg-amber-100 text-amber-800'
                              : r.activeNow
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {r.onBreakNow ? 'Istirahat' : r.activeNow ? 'Bekerja' : 'Offline'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold">{formatHoursMin(r.totalWorkSeconds)}</td>
                      <td className="px-4 py-3">
                        {formatHoursMin(r.totalBreakSeconds)}
                        {r.totalOverBreakSeconds > 0 && (
                          <span className="ml-1 text-rose-600 font-bold">
                            (+{Math.ceil(r.totalOverBreakSeconds / 60)}m)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-emerald-700 font-bold">{r.approvedOvertimeMinutes}m</td>
                      <td className="px-4 py-3 text-gray-600">{r.excessWorkMinutes}m</td>
                      <td className="px-4 py-3">
                        {r.forgotLogoutCount > 0 ? (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">{r.forgotLogoutCount}x</span>
                        ) : (
                          '0'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: C-LEVEL WORK HOUR POLICIES */}
        {tab === 'policies' && isCLevel && (
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Pengaturan Standar Jam Kerja per Jabatan / Divisi</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Hanya C-Level yang dapat mengubah standar jam kerja harian, kuota istirahat, target mingguan, &amp; aturan persetujuan.
              </p>
            </div>

            <div className="space-y-3">
              {policies.map((p, idx) => {
                const lockedForNonCeo = p.roleKey === 'C_LEVEL' && !isCeo;
                return (
                <div key={p.roleKey} className={`border rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end text-xs ${lockedForNonCeo ? 'border-gray-200 bg-gray-50/70' : 'border-gray-200 bg-white'}`}>
                  <div className="md:col-span-2">
                    <div className="font-bold text-gray-900 flex items-center gap-2 flex-wrap">
                      <span>{p.label}</span>
                      {lockedForNonCeo && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          Khusus CEO
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-gray-400">{p.roleKey}</div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">Kerja/Hari (menit)</label>
                    <input
                      type="number"
                      min={60}
                      disabled={lockedForNonCeo}
                      value={p.dailyWorkMinutes}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPolicies((prev) => prev.map((it, i) => (i === idx ? { ...it, dailyWorkMinutes: val } : it)));
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 font-mono disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">Istirahat/Hari (menit)</label>
                    <input
                      type="number"
                      min={0}
                      disabled={lockedForNonCeo}
                      value={p.dailyBreakMinutes}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPolicies((prev) => prev.map((it, i) => (i === idx ? { ...it, dailyBreakMinutes: val } : it)));
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 font-mono disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">Mingguan (menit)</label>
                    <input
                      type="number"
                      min={60}
                      disabled={lockedForNonCeo}
                      value={p.weeklyWorkMinutes}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPolicies((prev) => prev.map((it, i) => (i === idx ? { ...it, weeklyWorkMinutes: val } : it)));
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-gray-300 font-mono disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <button
                      type="button"
                      disabled={lockedForNonCeo}
                      onClick={() => handleSavePolicy(p)}
                      className="w-full h-8 rounded-lg bg-[#00A896] hover:bg-[#008f80] disabled:bg-gray-200 disabled:text-gray-500 disabled:cursor-not-allowed text-white font-bold cursor-pointer"
                    >
                      {lockedForNonCeo ? 'Terkunci' : 'Simpan'}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WorkHoursPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFB]" />}>
      <WorkHoursPageContent />
    </Suspense>
  );
}
