"use client";

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock,
  LayoutGrid,
  Settings,
  ShieldAlert,
  Trash2,
  UserCircle,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useWorkHours, formatDurationHMS, computeAutoEndTime } from '@/context/WorkHoursContext';
import {
  workHoursService,
  type ApprovalHistoryItem,
  type WorkApprovalItem,
  type WorkHourPolicy,
  type WorkScheduleItem,
} from '@/services/workHoursService';
import { OperationalTopBar } from '@/components/layout/OperationalTopBar';
import type { CmoRoleTab } from '@/components/cmo/CmoRoleSwitcher';
import AdminSidebar from '@/components/layout/admin/AdminSidebar';
import SPVSidebar from '@/components/layout/admin/supervisor/SPVSidebar';
import { SalesSidebar } from '@/components/sales/SalesSidebar';
import { SmSidebar } from '@/components/social-media/SmSidebar';
import { CmoSidebar } from '@/components/cmo/CmoSidebar';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { CustomDatePicker } from '@/components/ui/CustomDatePicker';
import { CustomTimePicker } from '@/components/ui/CustomTimePicker';
import { BypassRequestModal } from '@/components/work-hours/BypassRequestModal';
import { ModifiedRequestBanner } from '@/components/work-hours/ModifiedRequestBanner';
import { PendingBypassApprovalsSection } from '@/components/work-hours/PendingBypassApprovalsSection';
import { AdminPagination } from '@/components/admin/ui/AdminTable';

type TabKey = 'my' | 'history' | 'approvals' | 'recap' | 'policies';

const ROLE_DISPLAY_MAP: Record<string, string> = {
  C_LEVEL: 'C-Level',
  CEO: 'Chief Executive Officer',
  COO: 'Chief Operating Officer',
  CMO: 'Chief Marketing Officer',
  ADMIN_SPV: 'Admin Supervisor',
  SUPERVISOR_ADMIN: 'Supervisor Admin',
  ADMIN: 'Staff Admin',
  STAFF_ADMIN: 'Staff Admin',
  SALES_MARKETING_SPV: 'Sales Supervisor',
  SALES_SPV: 'Sales Supervisor',
  SALES: 'Sales Staff',
  MARKETING_SPV: 'Supervisor Marketing',
  MARKETING: 'Staff Marketing',
  CONTENT_CREATOR: 'Staff Marketing',
  BUSINESS_TEAM: 'Business Team',
  IT_TEAM: 'IT Team',
  DESIGN_TEAM: 'Design Team',
  QA_TEAM: 'QA Team',
};

function formatRoleDisplay(role?: string | null, jobTitle?: string | null): string {
  if (jobTitle && jobTitle.trim()) return jobTitle.trim();
  const key = String(role || '').toUpperCase();
  return ROLE_DISPLAY_MAP[key] || role || '-';
}

function formatHoursMin(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${h}h ${m}m`;
}

function getEffectiveApprovedSchedule(dateStr: string, schedules: WorkScheduleItem[]): WorkScheduleItem | null {
  const approved = schedules
    .filter((sc) => sc.status === 'APPROVED' && sc.workDate <= dateStr)
    .sort((a, b) => b.workDate.localeCompare(a.workDate));
  return approved[0] || null;
}

function getScheduleTransitionBetweenDays(
  newerDate: string,
  olderDate: string,
  schedules: WorkScheduleItem[]
): {
  effectiveDate: string;
  fromRange: string;
  toRange: string;
  reason?: string | null;
  isCompanyAssigned?: boolean;
} | null {
  if (!schedules || schedules.length === 0) return null;
  const newerSch = getEffectiveApprovedSchedule(newerDate, schedules);
  const olderSch = getEffectiveApprovedSchedule(olderDate, schedules);
  if (!newerSch || !olderSch) return null;
  const newerRange = `${newerSch.plannedStartTime} – ${newerSch.plannedEndTime} WIB`;
  const olderRange = `${olderSch.plannedStartTime} – ${olderSch.plannedEndTime} WIB`;
  if (newerRange === olderRange) return null;
  return {
    effectiveDate: newerSch.workDate,
    fromRange: olderRange,
    toRange: newerRange,
    reason: newerSch.changeReason,
    isCompanyAssigned: newerSch.isCompanyAssigned,
  };
}

function renderScheduleChangeDividerRow(
  transition: ReturnType<typeof getScheduleTransitionBetweenDays>,
  keyPrefix: string
) {
  if (!transition) return null;
  return (
    <tr key={`${keyPrefix}-sch-change`} className="bg-slate-50/90 border-y border-gray-200/80">
      <td colSpan={7} className="px-4 py-2.5 border-l-2 border-l-[#00A896]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-700">
              <span className="w-5 h-5 rounded-full bg-teal-50 border border-teal-200/80 text-[#007A74] inline-flex items-center justify-center shrink-0">
                <CalendarClock className="w-3 h-3" />
              </span>
              <span>Schedule Updated</span>
            </span>
            <span className="text-gray-300">&bull;</span>
            <span className="font-mono text-[10.5px] font-medium text-gray-500">
              Effective {transition.effectiveDate}
            </span>
            <div className="inline-flex items-center gap-1.5 ml-0.5">
              <span className="px-2 py-0.5 rounded-md bg-white border border-gray-200 font-mono text-[11px] text-gray-500">
                {transition.fromRange}
              </span>
              <span className="text-gray-400 font-semibold">&rarr;</span>
              <span className="px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200/90 font-mono text-[11px] font-semibold text-[#007A74]">
                {transition.toRange}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {transition.reason && (
              <span className="text-[11px] text-gray-500 italic truncate max-w-md">
                &ldquo;{transition.reason}&rdquo;
              </span>
            )}
            <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-[10px] font-medium text-gray-600">
              {transition.isCompanyAssigned ? 'Assigned by Manager' : 'Schedule Request'}
            </span>
          </div>
        </div>
      </td>
    </tr>
  );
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
  if (r === 'MARKETING' || r === 'MARKETING_SPV' || r === 'CONTENT_CREATOR') return 'social-media';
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
  if (r === 'MARKETING' || r === 'MARKETING_SPV' || r === 'CONTENT_CREATOR') return '/social-media';
  if (r === 'ADMIN_SPV' || r === 'SUPERVISOR_ADMIN') return '/admin/supervisor';
  return '/admin/staff';
}

function WorkHoursPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromParam = searchParams.get('from');
  const tabParam = searchParams.get('tab') as TabKey | null;
  const { user, logout } = useAuth();
  const activeTab = resolveWorkHoursActiveTab(fromParam, user?.role);
  const backHref = resolveBackHref(fromParam, user?.role);

  const {
    status,
    liveWorkSeconds,
    liveBreakSeconds,
    liveIdleGapSeconds,
    liveRemainingWorkSeconds,
    liveOverBreakSeconds,
    liveRemainingBreakSeconds,
    refreshStatus,
  } = useWorkHours();

  const validTabs: TabKey[] = ['my', 'history', 'approvals', 'recap', 'policies'];
  const [tab, setTab] = useState<TabKey>(
    tabParam && validTabs.includes(tabParam) ? tabParam : 'my'
  );

  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam)) {
      setTab(tabParam);
    }
  }, [tabParam]);

  useEffect(() => {
    const onTabEvent = (e: Event) => {
      const nextTab = (e as CustomEvent<TabKey>).detail;
      if (nextTab && validTabs.includes(nextTab)) {
        setTab(nextTab);
      }
    };
    window.addEventListener('work-hours:tab', onTabEvent);
    return () => window.removeEventListener('work-hours:tab', onTabEvent);
  }, []);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [schDate, setSchDate] = useState(getTomorrowWib());
  const [schStart, setSchStart] = useState('09:00');
  const [schReason, setSchReason] = useState('');
  const [submittingSch, setSubmittingSch] = useState(false);

  const [history, setHistory] = useState<{ schedules: WorkScheduleItem[]; sessions: any[]; approvals: WorkApprovalItem[] }>({
    schedules: [],
    sessions: [],
    approvals: [],
  });
  const [selectedSessionDay, setSelectedSessionDay] = useState<string | null>(null);
  const [modalSessionPage, setModalSessionPage] = useState(1);
  const [modalSessionLimit, setModalSessionLimit] = useState(10);
  const [sessionFromDate, setSessionFromDate] = useState('');
  const [sessionToDate, setSessionToDate] = useState('');
  const [sessionPage, setSessionPage] = useState(1);
  const [sessionLimit, setSessionLimit] = useState(10);

  const [bypassModalOpen, setBypassModalOpen] = useState(false);

  const [queue, setQueue] = useState<{
    todayAttendanceOverview?: { working: number; bypassed: number; overtime: number };
    pendingSchedules: WorkScheduleItem[];
    pendingBypassRequests?: WorkApprovalItem[];
    pendingEarlyLogouts: WorkApprovalItem[];
    pendingOvertimes: WorkApprovalItem[];
    forgotLogoutSessions: any[];
    manageableStaff: Array<{ id: string; workerId: string; name: string; role: string; jobTitle?: string | null }>;
    approvalHistory: ApprovalHistoryItem[];
  }>({
    todayAttendanceOverview: { working: 0, bypassed: 0, overtime: 0 },
    pendingSchedules: [],
    pendingBypassRequests: [],
    pendingEarlyLogouts: [],
    pendingOvertimes: [],
    forgotLogoutSessions: [],
    manageableStaff: [],
    approvalHistory: [],
  });
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'ALL' | 'APPROVED' | 'REJECTED'>('ALL');
  const [historyCategoryFilter, setHistoryCategoryFilter] = useState<'ALL' | 'SCHEDULE' | 'EARLY_LOGOUT' | 'OVERTIME'>('ALL');
  const [historySearch, setHistorySearch] = useState('');
  const [historyFromDate, setHistoryFromDate] = useState('');
  const [historyToDate, setHistoryToDate] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit, setHistoryLimit] = useState(10);

  // Tab 1: Submitted Work Schedules filters & pagination
  const [schStatusFilter, setSchStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [schTypeFilter, setSchTypeFilter] = useState<'ALL' | 'SELF' | 'CHANGE' | 'ASSIGNED'>('ALL');
  const [schFromDate, setSchFromDate] = useState('');
  const [schToDate, setSchToDate] = useState('');
  const [schPage, setSchPage] = useState(1);
  const [schLimit, setSchLimit] = useState(10);

  // Tab 2: My Overtime & Requests filters & pagination
  const [reqTypeFilter, setReqTypeFilter] = useState<'ALL' | 'EARLY_LOGOUT' | 'OVERTIME'>('ALL');
  const [reqStatusFilter, setReqStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [reqPage, setReqPage] = useState(1);
  const [reqLimit, setReqLimit] = useState(10);

  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [correctionTimes, setCorrectionTimes] = useState<Record<string, string>>({});
  const [assignUserId, setAssignUserId] = useState('');
  const [assignDate, setAssignDate] = useState(() => status?.workDate || getTomorrowWib());
  const [assignStart, setAssignStart] = useState('09:00');
  const [assignNotes, setAssignNotes] = useState('');

  const [recapStart, setRecapStart] = useState('');
  const [recapEnd, setRecapEnd] = useState('');
  const [recapRows, setRecapRows] = useState<any[]>([]);
  const [recapRoleFilter, setRecapRoleFilter] = useState<string>('ALL');
  const [recapStatusFilter, setRecapStatusFilter] = useState<'ALL' | 'WORKING' | 'BREAK' | 'OFFLINE'>('ALL');
  const [recapSearch, setRecapSearch] = useState('');
  const [recapPage, setRecapPage] = useState(1);
  const [recapLimit, setRecapLimit] = useState(10);

  // Staff Work History Modal (from clicking a row in Team Recap)
  const [staffHistoryTarget, setStaffHistoryTarget] = useState<{
    id: string;
    name: string;
    role: string;
    jobTitle?: string | null;
  } | null>(null);
  const [staffHistoryData, setStaffHistoryData] = useState<{
    schedules: WorkScheduleItem[];
    sessions: any[];
    approvals: WorkApprovalItem[];
  }>({ schedules: [], sessions: [], approvals: [] });
  const [staffHistoryLoading, setStaffHistoryLoading] = useState(false);
  const [staffHistoryError, setStaffHistoryError] = useState('');
  const [staffSessionFromDate, setStaffSessionFromDate] = useState('');
  const [staffSessionToDate, setStaffSessionToDate] = useState('');
  const [staffSessionPage, setStaffSessionPage] = useState(1);
  const [staffSessionLimit, setStaffSessionLimit] = useState(10);
  const [staffSelectedDay, setStaffSelectedDay] = useState<string | null>(null);
  const [staffDayDetailPage, setStaffDayDetailPage] = useState(1);
  const [staffDayDetailLimit, setStaffDayDetailLimit] = useState(10);
  const [staffReqTypeFilter, setStaffReqTypeFilter] = useState<'ALL' | 'EARLY_LOGOUT' | 'OVERTIME'>('ALL');
  const [staffReqStatusFilter, setStaffReqStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [staffReqPage, setStaffReqPage] = useState(1);
  const [staffReqLimit, setStaffReqLimit] = useState(10);

  const openStaffHistoryModal = async (staff: { id: string; name: string; role: string; jobTitle?: string | null }) => {
    setStaffHistoryTarget(staff);
    setStaffHistoryLoading(true);
    setStaffHistoryError('');
    setStaffSelectedDay(null);
    setStaffSessionFromDate('');
    setStaffSessionToDate('');
    setStaffSessionPage(1);
    setStaffDayDetailPage(1);
    setStaffReqTypeFilter('ALL');
    setStaffReqStatusFilter('ALL');
    setStaffReqPage(1);
    try {
      const data = await workHoursService.getStaffHistory(staff.id, { limit: 150 });
      setStaffHistoryData({
        schedules: data.schedules || [],
        sessions: data.sessions || [],
        approvals: data.approvals || [],
      });
    } catch (e: any) {
      setStaffHistoryError(e?.message || 'Failed to load staff work history.');
      setStaffHistoryData({ schedules: [], sessions: [], approvals: [] });
    } finally {
      setStaffHistoryLoading(false);
    }
  };

  const [policies, setPolicies] = useState<WorkHourPolicy[]>([]);

  const isCLevel = Boolean(status?.isCLevel);
  const isCeo = Boolean(status?.isCeo);
  const isSupervisor = Boolean(status?.isSupervisor || status?.isCLevel);

  const myShiftMinutes = (status?.policy?.dailyWorkMinutes || 480) + (status?.policy?.dailyBreakMinutes || 60);
  const myShiftHoursLabel = Number((myShiftMinutes / 60).toFixed(1));
  const { endTime: computedSchEnd, cappedAtMidnight: schCappedAtMidnight } = computeAutoEndTime(schStart, myShiftMinutes);
  const { endTime: computedAssignEnd, cappedAtMidnight: assignCappedAtMidnight } = computeAutoEndTime(assignStart, 540);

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
    if (tab === 'my' || tab === 'history') loadHistory();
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
        plannedEndTime: computedSchEnd,
        isChangeRequest: Boolean(status?.isAdminStaff),
        changeReason: schReason.trim() || undefined,
      });
      flash('ok', `Schedule proposal for ${schDate} submitted.`);
      setSchReason('');
      await Promise.all([refreshStatus(), loadHistory()]);
    } catch (err: any) {
      flash('err', err?.message || 'Failed to submit schedule.');
    } finally {
      setSubmittingSch(false);
    }
  };

  const handleReviewSchedule = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await workHoursService.reviewSchedule(id, decision, reviewNotes[id]);
      flash('ok', `Schedule ${decision === 'APPROVED' ? 'approved' : 'rejected'}.`);
      await loadApprovals();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to review schedule.');
    }
  };

  const handleDeleteSchedule = async (id: string, workDate: string) => {
    if (!window.confirm(`Delete work schedule for ${workDate}?`)) return;
    try {
      await workHoursService.deleteSchedule(id);
      flash('ok', `Work schedule for ${workDate} deleted.`);
      await Promise.all([refreshStatus(), loadHistory(), loadApprovals()]);
    } catch (err: any) {
      flash('err', err?.message || 'Failed to delete schedule.');
    }
  };

  const handleReviewApproval = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await workHoursService.reviewApproval(id, decision, reviewNotes[id]);
      flash('ok', `Request ${decision === 'APPROVED' ? 'approved' : 'rejected'}.`);
      await loadApprovals();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to review request.');
    }
  };

  const handleCorrectForgotLogout = async (sessionId: string) => {
    const t = correctionTimes[sessionId] || '18:00';
    try {
      await workHoursService.correctForgotLogout(sessionId, t, reviewNotes[sessionId] || 'Corrected by manager');
      flash('ok', 'Logout time corrected successfully.');
      await loadApprovals();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to correct session.');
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
        plannedEndTime: computedAssignEnd,
        notes: assignNotes,
      });
      flash('ok', 'Staff work schedule assigned.');
      setAssignNotes('');
      await loadApprovals();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to assign schedule.');
    }
  };

  const handleGrantBypass = async () => {
    if (!assignUserId) return;
    try {
      await workHoursService.grantBypass({
        targetUserId: assignUserId,
        workDate: status?.workDate,
        notes: assignNotes || 'C-Level login bypass',
      });
      flash('ok', 'Today\'s login bypass granted.');
      await loadApprovals();
    } catch (err: any) {
      flash('err', err?.message || 'Failed to grant bypass.');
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
      flash('ok', `Work hour policy for ${p.label} saved.`);
      await Promise.all([loadPolicies(), refreshStatus()]);
    } catch (err: any) {
      flash('err', err?.message || 'Failed to save policy.');
    }
  };

  const pendingBadgeCount =
    queue.pendingSchedules.length +
    (queue.pendingBypassRequests?.length || 0) +
    queue.pendingEarlyLogouts.length +
    queue.pendingOvertimes.length +
    queue.forgotLogoutSessions.length;

  const renderCeoSidebar = () => (
    <aside className="fixed inset-x-0 bottom-0 z-40 flex h-16 w-full shrink-0 select-none items-center border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:z-20 md:h-screen md:w-16 md:flex-col md:gap-6 md:border-r md:border-t-0 md:py-4">
      <Link href="/ceo" className="w-10 h-10 hidden md:flex items-center justify-center">
        <Image
          src="/assets/logo/toentoen-logo.png"
          alt="ToenToen Logo"
          width={40}
          height={40}
          className="w-10 h-10 rounded-xl object-contain shadow-xs"
        />
      </Link>
      <nav className="flex w-full flex-row items-center justify-around text-gray-400 md:w-auto md:flex-col md:justify-start md:gap-4">
        <Link
          href="/ceo"
          aria-label="CEO Organization Directory"
          className="group relative flex flex-col items-center gap-0.5 rounded-lg p-2 text-gray-400 hover:bg-teal-50/40 hover:text-[#007A74] transition-colors"
        >
          <LayoutGrid className="h-5 w-5" />
          <span className="text-[10px] font-medium leading-none md:hidden">CEO</span>
          <span className="pointer-events-none hidden md:block absolute left-full ml-3 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150 delay-0 group-hover:delay-200 z-50">
            CEO Organization Directory
          </span>
        </Link>
      </nav>
    </aside>
  );

  const renderRoleSidebar = () => {
    const from = String(fromParam || '').toLowerCase();
    const normalizedRole = String(user?.role || '').toUpperCase();

    if (from === 'admin-spv') return <SPVSidebar />;
    if (from === 'admin-staff') return <AdminSidebar />;
    if (from === 'sales') {
      return <SalesSidebar currentView="dashboard" onNavigate={() => router.push(backHref)} />;
    }
    if (from === 'social-media') {
      return <SmSidebar currentView="dashboard" onNavigate={() => router.push('/social-media')} />;
    }
    if (from === 'ceo') return renderCeoSidebar();
    if (from === 'coo' || from === 'cmo') {
      return <CmoSidebar currentView="dashboard" onNavigate={() => router.push(backHref)} />;
    }

    if (normalizedRole === 'ADMIN_SPV' || normalizedRole === 'SUPERVISOR_ADMIN') return <SPVSidebar />;
    if (normalizedRole === 'ADMIN' || normalizedRole === 'STAFF_ADMIN' || normalizedRole === 'STAFF') {
      return <AdminSidebar />;
    }
    if (normalizedRole.includes('SALES')) {
      return <SalesSidebar currentView="dashboard" onNavigate={() => router.push(backHref)} />;
    }
    if (normalizedRole === 'MARKETING' || normalizedRole === 'MARKETING_SPV' || normalizedRole === 'CONTENT_CREATOR') {
      return <SmSidebar currentView="dashboard" onNavigate={() => router.push('/social-media')} />;
    }
    if (normalizedRole === 'CEO') return renderCeoSidebar();
    if (['C_LEVEL', 'CMO', 'COO'].includes(normalizedRole)) {
      return <CmoSidebar currentView="dashboard" onNavigate={() => router.push('/coo')} />;
    }
    return <AdminSidebar />;
  };

  return (
    <div className="flex h-[100dvh] w-full bg-[#F9FAFB] font-sans text-gray-800 overflow-hidden">
      {renderRoleSidebar()}

      <div className="flex-1 h-[100dvh] overflow-y-auto overflow-x-hidden min-w-0 pb-24 md:pb-12">
        <div className="min-h-screen bg-[#F8FAFB] pb-8">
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
          <div>
            <h1 className="text-xl font-bold text-gray-900">Work Hours &amp; Internal Attendance</h1>
            <p className="text-xs text-gray-500">
              Track working hours, break time, idle/schedule gaps, schedule releases, exemptions, and team recaps.
            </p>
          </div>
          {status && !status.isCLevel && (
            <button
              type="button"
              onClick={() => setBypassModalOpen(true)}
              className="h-9 px-3.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Request Release / Exemption</span>
            </button>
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
            { key: 'my' as const, label: 'Work Hours & Schedule', icon: Clock, show: true },
            { key: 'history' as const, label: 'My History', icon: CalendarClock, show: true },
            {
              key: 'approvals' as const,
              label: `Manager Approvals${pendingBadgeCount > 0 ? ` (${pendingBadgeCount})` : ''}`,
              icon: ShieldAlert,
              show: isSupervisor,
            },
            { key: 'recap' as const, label: isCeo ? 'Company Recap (CEO)' : 'Team Recap', icon: Users, show: isSupervisor },
            { key: 'policies' as const, label: 'Work Hour Policies (C-Level)', icon: Settings, show: isCLevel },
          ]
            .filter((t) => t.show)
            .map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setTab(t.key);
                    const nextUrl = `/work-hours?tab=${t.key}${fromParam ? `&from=${encodeURIComponent(fromParam)}` : ''}`;
                    window.history.replaceState(null, '', nextUrl);
                  }}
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
          <div className="space-y-4">
            <ModifiedRequestBanner
              requests={status.pendingModifiedRequests || []}
              onResponded={refreshStatus}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white border border-teal-200/80 bg-teal-50/15 rounded-xl px-4 py-3 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Work Hours Today</span>
                <div className="text-2xl font-bold tabular-nums text-gray-900">
                  {formatDurationHMS(liveWorkSeconds)}
                </div>
                <p className="text-xs text-[#007A74] font-semibold tabular-nums">
                  Remaining: {formatDurationHMS(liveRemainingWorkSeconds)} • {status.todaySessionCount} session{status.todaySessionCount === 1 ? '' : 's'}
                </p>
              </div>

              <div className="bg-white border border-gray-200/90 rounded-xl px-4 py-3 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Break Time</span>
                <div
                  className={`text-2xl font-bold tabular-nums ${
                    liveOverBreakSeconds > 0 ? 'text-rose-600' : 'text-gray-900'
                  }`}
                >
                  {formatDurationHMS(liveBreakSeconds)}
                </div>
                <p className="text-xs text-gray-500 tabular-nums">
                  {liveOverBreakSeconds > 0
                    ? `Over-break +${formatDurationHMS(liveOverBreakSeconds)}`
                    : `Remaining: ${formatDurationHMS(liveRemainingBreakSeconds)}`}
                </p>
              </div>

              <div className="bg-white border border-gray-200/90 rounded-xl px-4 py-3 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Idle / Schedule Gap</span>
                <div className="text-2xl font-bold tabular-nums text-gray-900">
                  {formatDurationHMS(liveIdleGapSeconds)}
                </div>
                <p className="text-xs text-gray-500">
                  {(status.approvedExemptionMinutes ?? 0) > 0
                    ? `Exemption: ${((status.approvedExemptionMinutes ?? 0) / 60).toFixed(1)}h approved`
                    : 'Non-working gaps between sessions'}
                </p>
              </div>

              <div className="bg-white border border-gray-200/90 rounded-xl px-4 py-3 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Today&apos;s Schedule</span>
                <div className="text-lg font-bold text-gray-900 tabular-nums">
                  {status.todaySchedule
                    ? `${status.todaySchedule.plannedStartTime} – ${status.todaySchedule.plannedEndTime}`
                    : status.isCLevel
                      ? 'Flexible (C-Level)'
                      : 'Not Set'}
                </div>
                <p className="text-xs text-teal-700 font-medium">
                  Weekly: {formatHoursMin(status.weeklyNetWorkSeconds)} / {Math.round(status.weeklyTargetSeconds / 3600)}h
                </p>
              </div>
            </div>

            {/* Schedule Proposal / Same-Day Change Form */}
            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  {status.isAdminStaff
                    ? 'Request Work Schedule Change'
                    : 'Submit Work Schedule (H-1 or Same-Day Change)'}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {status.isCLevel
                    ? 'For C-Level accounts, submitted schedules are automatically approved and recorded in your personal recap (visible to the CEO).'
                    : 'Flexible hours may start at any time within the same day (00:00–23:59 WIB) and require direct manager approval.'}
                </p>
              </div>

              <form onSubmit={handleSubmitSchedule} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Date</label>
                  <CustomDatePicker
                    value={schDate}
                    onChange={setSchDate}
                    ariaLabel="Schedule Date"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Start Time (WIB)</label>
                  <CustomTimePicker
                    value={schStart}
                    onChange={setSchStart}
                    ariaLabel="Start Time (WIB)"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    End Time (Auto +{myShiftHoursLabel}h)
                  </label>
                  <CustomTimePicker
                    value={computedSchEnd}
                    readOnly
                    disabled
                    ariaLabel="End Time (Auto)"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    disabled={submittingSch}
                    className="w-full h-9 rounded-lg bg-[#00A896] hover:bg-[#008f80] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    {submittingSch ? 'Submitting...' : 'Submit Schedule'}
                  </button>
                </div>
                {schCappedAtMidnight && (
                  <div className="sm:col-span-4 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                    Exceeds 00:00 WIB daily cutoff — auto-capped at 23:59 WIB (subject to manager approval).
                  </div>
                )}
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    value={schReason}
                    onChange={(e) => setSchReason(e.target.value)}
                    placeholder="Notes or reason for schedule change (optional)..."
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs text-gray-800"
                  />
                </div>
              </form>
            </div>

            {/* Submitted / Requested Work Schedules */}
            {(() => {
              const filteredSchedules = history.schedules.filter((sc) => {
                if (schStatusFilter !== 'ALL' && sc.status !== schStatusFilter) return false;
                if (schTypeFilter === 'ASSIGNED' && !sc.isCompanyAssigned) return false;
                if (schTypeFilter === 'CHANGE' && !sc.isChangeRequest) return false;
                if (schTypeFilter === 'SELF' && (sc.isCompanyAssigned || sc.isChangeRequest)) return false;
                if (schFromDate && sc.workDate < schFromDate) return false;
                if (schToDate && sc.workDate > schToDate) return false;
                return true;
              });
              const totalSch = filteredSchedules.length;
              const totalSchPages = Math.max(1, Math.ceil(totalSch / schLimit));
              const safeSchPage = Math.min(schPage, totalSchPages);
              const pagedSchedules = filteredSchedules.slice((safeSchPage - 1) * schLimit, safeSchPage * schLimit);

              return (
                <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">Submitted Work Schedules</h3>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        Your recent schedule requests and their approval status.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <CustomSelect
                        size="xs"
                        value={schStatusFilter}
                        onChange={(val) => {
                          setSchStatusFilter(val as any);
                          setSchPage(1);
                        }}
                        className="w-36"
                        options={[
                          { value: 'ALL', label: 'All Statuses' },
                          { value: 'PENDING', label: 'Pending Approval' },
                          { value: 'APPROVED', label: 'Approved' },
                          { value: 'REJECTED', label: 'Rejected' },
                        ]}
                      />
                      <CustomSelect
                        size="xs"
                        value={schTypeFilter}
                        onChange={(val) => {
                          setSchTypeFilter(val as any);
                          setSchPage(1);
                        }}
                        className="w-36"
                        options={[
                          { value: 'ALL', label: 'All Types' },
                          { value: 'SELF', label: 'Self Proposal' },
                          { value: 'CHANGE', label: 'Change Request' },
                          { value: 'ASSIGNED', label: 'Assigned' },
                        ]}
                      />
                      <CustomDatePicker
                        size="xs"
                        value={schFromDate}
                        onChange={(val) => {
                          setSchFromDate(val);
                          setSchPage(1);
                        }}
                        ariaLabel="Schedule From Date"
                        className="w-32"
                      />
                      <span className="text-gray-400">&ndash;</span>
                      <CustomDatePicker
                        size="xs"
                        align="right"
                        value={schToDate}
                        onChange={(val) => {
                          setSchToDate(val);
                          setSchPage(1);
                        }}
                        ariaLabel="Schedule To Date"
                        className="w-32"
                      />
                      {(schStatusFilter !== 'ALL' || schTypeFilter !== 'ALL' || schFromDate || schToDate) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSchStatusFilter('ALL');
                            setSchTypeFilter('ALL');
                            setSchFromDate('');
                            setSchToDate('');
                            setSchPage(1);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-[11px] font-semibold text-gray-600 cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                  {pagedSchedules.length === 0 ? (
                    <div className="px-5 py-7 text-center text-xs text-gray-400">
                      {history.schedules.length === 0
                        ? 'No work schedules submitted yet.'
                        : 'No work schedules match the selected filters.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {pagedSchedules.map((sc) => (
                        <div
                          key={sc.id}
                          className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-gray-900">{sc.workDate}</span>
                              <span className="font-semibold text-teal-700">
                                {sc.plannedStartTime} – {sc.plannedEndTime} WIB
                              </span>
                              {sc.isCompanyAssigned && (
                                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-semibold">
                                  Assigned
                                </span>
                              )}
                              {sc.isChangeRequest && (
                                <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 text-[10px] font-semibold">
                                  Change Request
                                </span>
                              )}
                              {sc.bypassGranted && (
                                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-semibold">
                                  C-Level Bypass
                                </span>
                              )}
                            </div>
                            {sc.changeReason && (
                              <p className="text-[11px] text-gray-500">Note: {sc.changeReason}</p>
                            )}
                            {sc.reviewNotes && (
                              <p className="text-[11px] text-teal-700">Manager Note: {sc.reviewNotes}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                                sc.status === 'APPROVED'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : sc.status === 'REJECTED'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {sc.status === 'APPROVED'
                                ? 'Approved'
                                : sc.status === 'REJECTED'
                                  ? 'Rejected'
                                  : 'Pending Approval'}
                            </span>
                            {(sc.status === 'PENDING' ||
                              sc.status === 'REJECTED' ||
                              sc.workDate > (status?.workDate || '') ||
                              isCLevel) &&
                              (!sc.isCompanyAssigned || isCLevel) && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSchedule(sc.id, sc.workDate)}
                                  title="Delete schedule"
                                  aria-label="Delete schedule"
                                  className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {totalSch > 0 && (
                    <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100">
                      <AdminPagination
                        page={safeSchPage}
                        limit={schLimit}
                        total={totalSch}
                        totalPages={totalSchPages}
                        itemCount={pagedSchedules.length}
                        onPageChange={setSchPage}
                        onLimitChange={(val) => {
                          setSchLimit(val);
                          setSchPage(1);
                        }}
                        limitOptions={[10, 20, 30]}
                      />
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* TAB 2: MY HISTORY */}
        {tab === 'history' && (() => {
          type DayGroup = {
            workDate: string;
            sessions: any[];
            firstLoginAt: string;
            lastLogoutAt: string | null;
            hasActive: boolean;
            hasForgotLogout: boolean;
            totalNetWorkSeconds: number;
            totalBreakSeconds: number;
            totalOverBreakSeconds: number;
          };

          const dayMap = new Map<string, DayGroup>();
          for (const s of history.sessions) {
            const key = String(s.workDate || '');
            const existing = dayMap.get(key);
            if (!existing) {
              dayMap.set(key, {
                workDate: key,
                sessions: [s],
                firstLoginAt: s.loginAt,
                lastLogoutAt: s.logoutAt || null,
                hasActive: s.status === 'ACTIVE' || !s.logoutAt,
                hasForgotLogout: Boolean(s.forgotLogout),
                totalNetWorkSeconds: Number(s.netWorkSeconds || 0),
                totalBreakSeconds: Number(s.totalBreakSeconds || 0),
                totalOverBreakSeconds: Number(s.overBreakSeconds || 0),
              });
            } else {
              existing.sessions.push(s);
              if (new Date(s.loginAt).getTime() < new Date(existing.firstLoginAt).getTime()) {
                existing.firstLoginAt = s.loginAt;
              }
              if (s.status === 'ACTIVE' || !s.logoutAt) {
                existing.hasActive = true;
                existing.lastLogoutAt = null;
              } else if (!existing.hasActive && s.logoutAt) {
                if (
                  !existing.lastLogoutAt ||
                  new Date(s.logoutAt).getTime() > new Date(existing.lastLogoutAt).getTime()
                ) {
                  existing.lastLogoutAt = s.logoutAt;
                }
              }
              if (s.forgotLogout) existing.hasForgotLogout = true;
              existing.totalNetWorkSeconds += Number(s.netWorkSeconds || 0);
              existing.totalBreakSeconds += Number(s.totalBreakSeconds || 0);
              existing.totalOverBreakSeconds += Number(s.overBreakSeconds || 0);
            }
          }

          const dailyGroups = Array.from(dayMap.values());
          const filteredDailyGroups = dailyGroups.filter((day) => {
            if (sessionFromDate && day.workDate < sessionFromDate) return false;
            if (sessionToDate && day.workDate > sessionToDate) return false;
            return true;
          });
          const totalDays = filteredDailyGroups.length;
          const totalSessionPages = Math.max(1, Math.ceil(totalDays / sessionLimit));
          const safeSessionPage = Math.min(sessionPage, totalSessionPages);
          const pagedDailyGroups = filteredDailyGroups.slice(
            (safeSessionPage - 1) * sessionLimit,
            safeSessionPage * sessionLimit
          );
          const activeDayGroup = selectedSessionDay ? dayMap.get(selectedSessionDay) || null : null;

          return (
          <div className="space-y-4">
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <span className="font-bold text-sm text-gray-900 block">My Work Sessions</span>
                  <span className="text-[11px] text-gray-400">Click any day row to view login &amp; logout details</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-gray-500">From</span>
                  <CustomDatePicker
                    size="xs"
                    value={sessionFromDate}
                    onChange={(val) => {
                      setSessionFromDate(val);
                      setSessionPage(1);
                    }}
                    ariaLabel="From date"
                    className="w-36"
                  />
                  <span className="text-[11px] font-medium text-gray-500">To</span>
                  <CustomDatePicker
                    size="xs"
                    value={sessionToDate}
                    onChange={(val) => {
                      setSessionToDate(val);
                      setSessionPage(1);
                    }}
                    ariaLabel="To date"
                    align="right"
                    className="w-36"
                  />
                  {(sessionFromDate || sessionToDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSessionFromDate('');
                        setSessionToDate('');
                        setSessionPage(1);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-[11px] font-semibold text-gray-600 cursor-pointer transition-colors"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">First Login</th>
                      <th className="px-4 py-2.5">Last Logout</th>
                      <th className="px-4 py-2.5">Total Work</th>
                      <th className="px-4 py-2.5">Total Break</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Sessions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {pagedDailyGroups.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                          {dailyGroups.length === 0
                            ? 'No work sessions recorded yet.'
                            : 'No work sessions match the selected date range.'}
                        </td>
                      </tr>
                    ) : (
                      pagedDailyGroups.map((day, idx) => {
                        const nextOlderDay = pagedDailyGroups[idx + 1];
                        const transition = nextOlderDay
                          ? getScheduleTransitionBetweenDays(day.workDate, nextOlderDay.workDate, history.schedules)
                          : null;
                        return (
                        <React.Fragment key={day.workDate}>
                        <tr
                          onClick={() => {
                            setSelectedSessionDay(day.workDate);
                            setModalSessionPage(1);
                          }}
                          className="hover:bg-teal-50/40 transition-colors cursor-pointer group"
                          title="Click to view session details"
                        >
                          <td className="px-4 py-3 font-mono font-semibold text-gray-900">{day.workDate}</td>
                          <td className="px-4 py-3 text-gray-700">
                            {new Date(day.firstLoginAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-4 py-3 text-gray-700">
                            {day.hasActive || !day.lastLogoutAt
                              ? 'Active'
                              : new Date(day.lastLogoutAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-4 py-3 font-semibold text-gray-900">{formatHoursMin(day.totalNetWorkSeconds)}</td>
                          <td className="px-4 py-3 text-gray-700">
                            {formatHoursMin(day.totalBreakSeconds)}
                            {day.totalOverBreakSeconds > 0 && (
                              <span className="ml-1.5 text-rose-600 font-bold">
                                (+{Math.ceil(day.totalOverBreakSeconds / 60)}m over)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                day.hasActive
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : day.hasForgotLogout
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-gray-100 text-gray-700'
                              }`}
                            >
                              {day.hasActive
                                ? 'ACTIVE'
                                : day.hasForgotLogout
                                  ? 'Forgot Logout (Auto 00:00)'
                                  : 'COMPLETED'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007A74] group-hover:underline">
                              <span>
                                {day.sessions.length} {day.sessions.length === 1 ? 'session' : 'sessions'}
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-[#007A74] transition-colors" />
                            </span>
                          </td>
                        </tr>
                        {renderScheduleChangeDividerRow(transition, `my-${day.workDate}`)}
                        </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {totalDays > 0 && (
                <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100">
                  <AdminPagination
                    page={safeSessionPage}
                    limit={sessionLimit}
                    total={totalDays}
                    totalPages={totalSessionPages}
                    itemCount={pagedDailyGroups.length}
                    onPageChange={setSessionPage}
                    onLimitChange={(val) => {
                      setSessionLimit(val);
                      setSessionPage(1);
                    }}
                    limitOptions={[10, 20, 30]}
                  />
                </div>
              )}
            </div>

            {/* Day Session Detail Modal */}
            {activeDayGroup && (() => {
              const totalModalSessions = activeDayGroup.sessions.length;
              const totalModalPages = Math.max(1, Math.ceil(totalModalSessions / modalSessionLimit));
              const safeModalPage = Math.min(modalSessionPage, totalModalPages);
              const pagedModalSessions = activeDayGroup.sessions.slice(
                (safeModalPage - 1) * modalSessionLimit,
                safeModalPage * modalSessionLimit
              );

              return (
              <div
                onClick={() => setSelectedSessionDay(null)}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 sm:p-6"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-4xl max-h-[85vh] bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
                >
                  <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-4 shrink-0 bg-white">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-base font-bold text-gray-900">
                          Work Session Activity
                        </h3>
                        <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-md bg-gray-100 text-gray-700">
                          {activeDayGroup.workDate}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
                        <span className="px-2 py-0.5 rounded-md bg-gray-50 border border-gray-200/80">
                          <strong>{activeDayGroup.sessions.length}</strong>{' '}
                          {activeDayGroup.sessions.length === 1 ? 'session' : 'sessions'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-teal-50/70 border border-teal-200/70 text-[#007A74]">
                          Total Work: <strong>{formatHoursMin(activeDayGroup.totalNetWorkSeconds)}</strong>
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-gray-50 border border-gray-200/80">
                          Total Break: <strong>{formatHoursMin(activeDayGroup.totalBreakSeconds)}</strong>
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSessionDay(null)}
                      className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                      aria-label="Close modal"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-auto custom-scrollbar">
                    <table className="w-full text-left text-xs min-w-[640px]">
                      <thead className="bg-gray-50/95 text-gray-500 uppercase text-[10px] tracking-wider sticky top-0 border-b border-gray-100">
                        <tr>
                          <th className="px-5 py-3">Date</th>
                          <th className="px-5 py-3">Login</th>
                          <th className="px-5 py-3">Logout</th>
                          <th className="px-5 py-3">Work Duration</th>
                          <th className="px-5 py-3">Break</th>
                          <th className="px-5 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {pagedModalSessions.map((s) => (
                          <tr key={s.id} className="hover:bg-gray-50/70 transition-colors">
                            <td className="px-5 py-3.5 font-mono font-semibold text-gray-800 whitespace-nowrap">{s.workDate}</td>
                            <td className="px-5 py-3.5 text-gray-700 tabular-nums whitespace-nowrap">
                              {new Date(s.loginAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="px-5 py-3.5 text-gray-700 tabular-nums whitespace-nowrap">
                              {s.logoutAt
                                ? new Date(s.logoutAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
                                : 'Active'}
                            </td>
                            <td className="px-5 py-3.5 font-semibold text-gray-900 tabular-nums whitespace-nowrap">{formatHoursMin(s.netWorkSeconds)}</td>
                            <td className="px-5 py-3.5 text-gray-700 tabular-nums whitespace-nowrap">
                              {formatHoursMin(s.totalBreakSeconds)}
                              {s.overBreakSeconds > 0 && (
                                <span className="ml-1.5 text-rose-600 font-bold">
                                  (+{Math.ceil(s.overBreakSeconds / 60)}m over)
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 whitespace-nowrap">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  s.forgotLogout
                                    ? 'bg-rose-100 text-rose-700'
                                    : s.status === 'ACTIVE'
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : 'bg-gray-100 text-gray-700'
                                }`}
                              >
                                {s.forgotLogout ? 'Forgot Logout (Auto 00:00)' : s.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {totalModalSessions > 0 && (
                    <div className="px-6 py-3 bg-gray-50/70 border-t border-gray-100 shrink-0">
                      <AdminPagination
                        page={safeModalPage}
                        limit={modalSessionLimit}
                        total={totalModalSessions}
                        totalPages={totalModalPages}
                        itemCount={pagedModalSessions.length}
                        onPageChange={setModalSessionPage}
                        onLimitChange={(val) => {
                          setModalSessionLimit(val);
                          setModalSessionPage(1);
                        }}
                        limitOptions={[5, 10, 20]}
                      />
                    </div>
                  )}
                </div>
              </div>
              );
            })()}

            {(() => {
              const filteredReqs = history.approvals.filter((a) => {
                if (reqTypeFilter === 'EARLY_LOGOUT' && a.type !== 'EARLY_LOGOUT') return false;
                if (reqTypeFilter === 'OVERTIME' && a.type === 'EARLY_LOGOUT') return false;
                if (reqStatusFilter !== 'ALL' && a.status !== reqStatusFilter) return false;
                return true;
              });
              const totalReqs = filteredReqs.length;
              const totalReqPages = Math.max(1, Math.ceil(totalReqs / reqLimit));
              const safeReqPage = Math.min(reqPage, totalReqPages);
              const pagedReqs = filteredReqs.slice((safeReqPage - 1) * reqLimit, safeReqPage * reqLimit);

              return (
                <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                    <span className="font-bold text-sm text-gray-900">
                      My Overtime &amp; Requests
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <CustomSelect
                        size="xs"
                        value={reqTypeFilter}
                        onChange={(val) => {
                          setReqTypeFilter(val as any);
                          setReqPage(1);
                        }}
                        className="w-40"
                        options={[
                          { value: 'ALL', label: 'All Types' },
                          { value: 'EARLY_LOGOUT', label: 'Early Logout' },
                          { value: 'OVERTIME', label: 'Overtime / Excess' },
                        ]}
                      />
                      <CustomSelect
                        size="xs"
                        align="right"
                        value={reqStatusFilter}
                        onChange={(val) => {
                          setReqStatusFilter(val as any);
                          setReqPage(1);
                        }}
                        className="w-36"
                        options={[
                          { value: 'ALL', label: 'All Statuses' },
                          { value: 'PENDING', label: 'Pending' },
                          { value: 'APPROVED', label: 'Approved' },
                          { value: 'REJECTED', label: 'Rejected' },
                        ]}
                      />
                    </div>
                  </div>
                  <div className="p-4 space-y-2 text-xs">
                    {pagedReqs.length === 0 ? (
                      <p className="text-gray-400 text-center py-4">
                        {history.approvals.length === 0
                          ? 'No overtime or early logout requests yet.'
                          : 'No requests match the selected filters.'}
                      </p>
                    ) : (
                      pagedReqs.map((a) => (
                        <div key={a.id} className="border border-gray-200 rounded-lg p-3 flex flex-wrap justify-between gap-2">
                          <div>
                            <span className="font-bold text-gray-900">
                              {a.type === 'EARLY_LOGOUT' ? 'Early Logout Request' : `Excess Work Hours (${a.excessMinutes} min)`}
                            </span>
                            <span className="ml-2 text-gray-400 font-mono">{a.workDate}</span>
                            {a.reason && <p className="text-gray-600 mt-0.5">Reason: {a.reason}</p>}
                            {a.reviewNotes && <p className="text-teal-700 mt-0.5">Manager Note: {a.reviewNotes}</p>}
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
                                ? 'Excess Work Hours'
                                : a.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                  {totalReqs > 0 && (
                    <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100">
                      <AdminPagination
                        page={safeReqPage}
                        limit={reqLimit}
                        total={totalReqs}
                        totalPages={totalReqPages}
                        itemCount={pagedReqs.length}
                        onPageChange={setReqPage}
                        onLimitChange={(val) => {
                          setReqLimit(val);
                          setReqPage(1);
                        }}
                        limitOptions={[10, 20, 30]}
                      />
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
          );
        })()}

        {/* TAB 3: MANAGER APPROVALS */}
        {tab === 'approvals' && isSupervisor && (
          <div className="space-y-5">
            <PendingBypassApprovalsSection
              overview={queue.todayAttendanceOverview}
              requests={queue.pendingBypassRequests || []}
              onUpdated={async () => {
                await Promise.all([loadApprovals(), refreshStatus()]);
              }}
            />

            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Assign Staff Schedule (Admin Contract) {isCLevel ? '& Login Bypass' : ''}
              </h3>
              <form onSubmit={handleAssignSchedule} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Select Staff</label>
                  <CustomSelect
                    size="sm"
                    value={assignUserId}
                    onChange={setAssignUserId}
                    placeholder="Select staff..."
                    triggerClassName="!rounded-xl !py-2 !border-gray-200 !font-semibold"
                    options={queue.manageableStaff.map((u) => ({
                      value: u.id,
                      label: u.name,
                    }))}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Date</label>
                  <CustomDatePicker
                    value={assignDate}
                    onChange={setAssignDate}
                    ariaLabel="Assign Date"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Start</label>
                  <CustomTimePicker
                    value={assignStart}
                    onChange={setAssignStart}
                    ariaLabel="Assign Start Time"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">End (Auto +9h)</label>
                  <CustomTimePicker
                    value={computedAssignEnd}
                    readOnly
                    disabled
                    ariaLabel="Assign End Time"
                  />
                </div>
                {assignCappedAtMidnight && (
                  <div className="sm:col-span-5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                    Exceeds 00:00 WIB daily cutoff — auto-capped at 23:59 WIB.
                  </div>
                )}
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    value={assignNotes}
                    onChange={(e) => setAssignNotes(e.target.value)}
                    placeholder="Schedule notes / bypass reason..."
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 h-9 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-xs font-bold cursor-pointer"
                  >
                    Assign Schedule
                  </button>
                  {isCLevel && (
                    <button
                      type="button"
                      onClick={handleGrantBypass}
                      className="h-9 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Bypass Today
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Pending Schedule Proposals ({queue.pendingSchedules.length})
              </h3>
              {queue.pendingSchedules.length === 0 ? (
                <p className="text-xs text-gray-400">No schedule proposals waiting for approval.</p>
              ) : (
                queue.pendingSchedules.map((sc) => (
                  <div key={sc.id} className="border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-gray-900">
                        {sc.user?.name} <span className="font-normal text-gray-500">({sc.user?.role})</span>
                      </p>
                      <p className="text-teal-700 font-semibold mt-0.5">
                        {sc.workDate} • {sc.plannedStartTime} – {sc.plannedEndTime} WIB
                        {sc.isChangeRequest ? ' (Schedule Change)' : ''}
                      </p>
                      {sc.changeReason && <p className="text-gray-600 mt-0.5">Reason: {sc.changeReason}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Notes (optional)"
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

            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Admin Early Logout Requests ({queue.pendingEarlyLogouts.length})
              </h3>
              {queue.pendingEarlyLogouts.length === 0 ? (
                <p className="text-xs text-gray-400">No pending early logout requests.</p>
              ) : (
                queue.pendingEarlyLogouts.map((req) => (
                  <div key={req.id} className="border border-amber-200 bg-amber-50/40 rounded-xl p-3.5 flex flex-col sm:flex-row justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-gray-900">{req.user?.name} ({req.workDate})</p>
                      <p className="text-gray-700 mt-0.5">Reason: &ldquo;{req.reason}&rdquo;</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Manager note"
                        value={reviewNotes[req.id] || ''}
                        onChange={(e) => setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-xs w-44"
                      />
                      <button
                        type="button"
                        onClick={() => handleReviewApproval(req.id, 'APPROVED')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                      >
                        Approve &amp; End Session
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

            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Overtime vs Excess Work Hours Review ({queue.pendingOvertimes.length})
              </h3>
              {queue.pendingOvertimes.length === 0 ? (
                <p className="text-xs text-gray-400">No pending overtime reviews.</p>
              ) : (
                queue.pendingOvertimes.map((req) => (
                  <div key={req.id} className="border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <p className="font-bold text-gray-900">
                        {req.user?.name} ({req.user?.role}) • <span className="text-teal-700">+{req.excessMinutes} min</span>
                      </p>
                      <p className="text-gray-500">Date: {req.workDate}</p>
                      {req.salesDailyGoalsMet === false && (
                        <span className="inline-block px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold text-[10px]">
                          Sales Daily Goals Not Met → Ineligible for Overtime
                        </span>
                      )}
                      {req.salesDailyGoalsMet === true && (
                        <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                          Sales Daily Goals Achieved
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Follow-up note"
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
                        Reject (Excess Hours)
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">
                Forgot Logout Reports — Auto-Logout 00:00 WIB ({queue.forgotLogoutSessions.length})
              </h3>
              {queue.forgotLogoutSessions.length === 0 ? (
                <p className="text-xs text-gray-400">No uncorrected forgot-logout sessions.</p>
              ) : (
                queue.forgotLogoutSessions.map((s) => (
                  <div key={s.id} className="border border-rose-200 bg-rose-50/40 rounded-xl p-3.5 flex flex-col sm:flex-row justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-gray-900">{s.user?.name} ({s.workDate})</p>
                      <p className="text-gray-600">
                        Login: {new Date(s.loginAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} • Counted until 00:00 ({formatHoursMin(s.netWorkSeconds)})
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CustomTimePicker
                        size="xs"
                        value={correctionTimes[s.id] || '18:00'}
                        onChange={(val) => setCorrectionTimes((prev) => ({ ...prev, [s.id]: val }))}
                        className="w-28"
                        ariaLabel="Corrected Logout Time"
                      />
                      <input
                        type="text"
                        placeholder="Correction note"
                        value={reviewNotes[s.id] || ''}
                        onChange={(e) => setReviewNotes((prev) => ({ ...prev, [s.id]: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-xs w-40"
                      />
                      <button
                        type="button"
                        onClick={() => handleCorrectForgotLogout(s.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white font-bold cursor-pointer"
                      >
                        Correct Logout Time
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Approval History (Approved & Rejected) */}
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Approval History</h3>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    Audit log of approved and rejected work schedules, early logouts, and overtime reviews.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => {
                      setHistorySearch(e.target.value);
                      setHistoryPage(1);
                    }}
                    placeholder="Search staff name or email..."
                    className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 w-48 focus:outline-none focus:border-[#00A896]"
                  />
                  <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5">
                    {(['ALL', 'APPROVED', 'REJECTED'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setHistoryStatusFilter(st);
                          setHistoryPage(1);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                          historyStatusFilter === st
                            ? 'bg-white text-gray-900 shadow-sm'
                            : 'text-gray-500 hover:text-gray-800'
                        }`}
                      >
                        {st === 'ALL' ? 'All' : st === 'APPROVED' ? 'Approved' : 'Rejected'}
                      </button>
                    ))}
                  </div>
                  <CustomSelect
                    size="xs"
                    align="right"
                    value={historyCategoryFilter}
                    onChange={(val) => {
                      setHistoryCategoryFilter(val as any);
                      setHistoryPage(1);
                    }}
                    className="w-36"
                    options={[
                      { value: 'ALL', label: 'All Types' },
                      { value: 'SCHEDULE', label: 'Work Schedule' },
                      { value: 'EARLY_LOGOUT', label: 'Early Logout' },
                      { value: 'OVERTIME', label: 'Overtime' },
                    ]}
                  />
                  <CustomDatePicker
                    size="xs"
                    value={historyFromDate}
                    onChange={(val) => {
                      setHistoryFromDate(val);
                      setHistoryPage(1);
                    }}
                    ariaLabel="Approval History From Date"
                    className="w-32"
                  />
                  <span className="text-gray-400">&ndash;</span>
                  <CustomDatePicker
                    size="xs"
                    align="right"
                    value={historyToDate}
                    onChange={(val) => {
                      setHistoryToDate(val);
                      setHistoryPage(1);
                    }}
                    ariaLabel="Approval History To Date"
                    className="w-32"
                  />
                  {(historySearch || historyStatusFilter !== 'ALL' || historyCategoryFilter !== 'ALL' || historyFromDate || historyToDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setHistorySearch('');
                        setHistoryStatusFilter('ALL');
                        setHistoryCategoryFilter('ALL');
                        setHistoryFromDate('');
                        setHistoryToDate('');
                        setHistoryPage(1);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-[11px] font-semibold text-gray-600 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {(() => {
                const q = historySearch.trim().toLowerCase();
                const filteredHistory = (queue.approvalHistory || []).filter((item) => {
                  if (historyStatusFilter !== 'ALL' && item.status !== historyStatusFilter) return false;
                  if (historyCategoryFilter !== 'ALL' && item.category !== historyCategoryFilter) return false;
                  if (historyFromDate && item.workDate < historyFromDate) return false;
                  if (historyToDate && item.workDate > historyToDate) return false;
                  if (q) {
                    const nameMatch = (item.user?.name || '').toLowerCase().includes(q);
                    const emailMatch = (item.user?.email || '').toLowerCase().includes(q);
                    if (!nameMatch && !emailMatch) return false;
                  }
                  return true;
                });

                const totalHistory = filteredHistory.length;
                const totalHistoryPages = Math.max(1, Math.ceil(totalHistory / historyLimit));
                const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
                const pagedHistory = filteredHistory.slice(
                  (safeHistoryPage - 1) * historyLimit,
                  safeHistoryPage * historyLimit
                );

                if (pagedHistory.length === 0) {
                  return (
                    <div className="px-5 py-8 text-center text-xs text-gray-400">
                      No approval history matching the selected filter.
                    </div>
                  );
                }

                return (
                  <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-50 text-gray-500 uppercase text-[10px]">
                        <tr>
                          <th className="px-4 py-2.5">Name / Role</th>
                          <th className="px-4 py-2.5">Email</th>
                          <th className="px-4 py-2.5">Type</th>
                          <th className="px-4 py-2.5">Work Date &amp; Detail</th>
                          <th className="px-4 py-2.5">Decision</th>
                          <th className="px-4 py-2.5">Reviewed By</th>
                          <th className="px-4 py-2.5">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {pagedHistory.map((item) => (
                          <tr key={item.id} className="hover:bg-gray-50/60">
                            <td className="px-4 py-3">
                              <div className="font-bold text-gray-900">{item.user.name}</div>
                              <div className="text-[11px] text-gray-500">
                                {formatRoleDisplay(item.user.role, item.user.jobTitle)}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-gray-600">
                              {item.user.email || <span className="text-gray-300">-</span>}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  item.category === 'SCHEDULE'
                                    ? 'bg-teal-50 text-teal-700'
                                    : item.category === 'EARLY_LOGOUT'
                                      ? 'bg-amber-50 text-amber-800'
                                      : 'bg-indigo-50 text-indigo-700'
                                }`}
                              >
                                {item.subType}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-mono font-semibold text-gray-900">
                                {item.workDate} • {item.summary}
                              </div>
                              {item.reason && (
                                <div className="text-[11px] text-gray-500 mt-0.5">Reason: {item.reason}</div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  item.status === 'APPROVED'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {item.status === 'APPROVED' ? 'Approved' : 'Rejected'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-gray-800">{item.reviewerName || 'System / Auto'}</div>
                              <div className="text-[10px] text-gray-400">
                                {new Date(item.reviewedAt).toLocaleString('en-GB', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-gray-600 max-w-xs">
                              {item.reviewNotes || <span className="text-gray-300">-</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100">
                    <AdminPagination
                      page={safeHistoryPage}
                      limit={historyLimit}
                      total={totalHistory}
                      totalPages={totalHistoryPages}
                      itemCount={pagedHistory.length}
                      onPageChange={setHistoryPage}
                      onLimitChange={(val) => {
                        setHistoryLimit(val);
                        setHistoryPage(1);
                      }}
                      limitOptions={[10, 20, 50]}
                    />
                  </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB 4: TEAM / CEO RECAP */}
        {tab === 'recap' && isSupervisor && (() => {
          const roleOptions = Array.from(
            new Set(recapRows.map((r) => formatRoleDisplay(r.user.role, r.user.jobTitle)))
          ).sort((a, b) => a.localeCompare(b));
          const rq = recapSearch.trim().toLowerCase();
          const filteredRecapRows = recapRows.filter((r) => {
            if (recapRoleFilter !== 'ALL' && formatRoleDisplay(r.user.role, r.user.jobTitle) !== recapRoleFilter) {
              return false;
            }
            if (recapStatusFilter === 'WORKING' && (!r.activeNow || r.onBreakNow)) return false;
            if (recapStatusFilter === 'BREAK' && !r.onBreakNow) return false;
            if (recapStatusFilter === 'OFFLINE' && (r.activeNow || r.onBreakNow)) return false;
            if (rq) {
              const nameMatch = (r.user?.name || '').toLowerCase().includes(rq);
              const roleMatch = formatRoleDisplay(r.user.role, r.user.jobTitle).toLowerCase().includes(rq);
              if (!nameMatch && !roleMatch) return false;
            }
            return true;
          });
          const totalRecap = filteredRecapRows.length;
          const totalRecapPages = Math.max(1, Math.ceil(totalRecap / recapLimit));
          const safeRecapPage = Math.min(recapPage, totalRecapPages);
          const pagedRecapRows = filteredRecapRows.slice(
            (safeRecapPage - 1) * recapLimit,
            safeRecapPage * recapLimit
          );

          return (
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    {isCeo ? 'Company-Wide Work Hours Recap (CEO)' : 'Team & Personal Work Hours Recap'}
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    {isCeo
                      ? 'Monitor total work hours, over-breaks, forgot-logout incidents, and overtime across all divisions and C-Level.'
                      : 'Monitor total work hours for staff under your authority along with your personal recap.'}
                  </p>
                </div>
                <span className="text-[11px] text-gray-400">Click any staff row to view full work history</span>
              </div>

              <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 text-xs">
                <input
                  type="text"
                  value={recapSearch}
                  onChange={(e) => {
                    setRecapSearch(e.target.value);
                    setRecapPage(1);
                  }}
                  placeholder="Search staff name..."
                  className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 flex-1 min-w-[160px] focus:outline-none focus:border-[#00A896]"
                />
                <CustomSelect
                  size="xs"
                  align="left"
                  value={recapRoleFilter}
                  onChange={(val) => {
                    setRecapRoleFilter(val);
                    setRecapPage(1);
                  }}
                  className="w-40 shrink-0"
                  options={[
                    { value: 'ALL', label: 'All Roles' },
                    ...roleOptions.map((roleLabel) => ({ value: roleLabel, label: roleLabel })),
                  ]}
                />
                <CustomSelect
                  size="xs"
                  align="left"
                  value={recapStatusFilter}
                  onChange={(val) => {
                    setRecapStatusFilter(val as any);
                    setRecapPage(1);
                  }}
                  className="w-32 shrink-0"
                  options={[
                    { value: 'ALL', label: 'All Statuses' },
                    { value: 'WORKING', label: 'Working' },
                    { value: 'BREAK', label: 'On Break' },
                    { value: 'OFFLINE', label: 'Offline' },
                  ]}
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <CustomDatePicker
                    size="xs"
                    value={recapStart}
                    onChange={(val) => {
                      setRecapStart(val);
                      setRecapPage(1);
                    }}
                    className="w-32"
                    ariaLabel="Recap Start Date"
                  />
                  <span className="text-gray-400">&ndash;</span>
                  <CustomDatePicker
                    size="xs"
                    align="right"
                    value={recapEnd}
                    onChange={(val) => {
                      setRecapEnd(val);
                      setRecapPage(1);
                    }}
                    className="w-32"
                    ariaLabel="Recap End Date"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRecapPage(1);
                    loadRecap();
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white font-bold cursor-pointer shrink-0 transition-colors"
                >
                  Filter
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-2.5">Name / Role</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Total Work</th>
                    <th className="px-4 py-2.5">Remaining Today</th>
                    <th className="px-4 py-2.5">Break / Over</th>
                    <th className="px-4 py-2.5">Idle Gap</th>
                    <th className="px-4 py-2.5">Overtime</th>
                    <th className="px-4 py-2.5">Excess Hours</th>
                    <th className="px-4 py-2.5">Forgot Logout</th>
                    <th className="px-4 py-2.5 text-right">History</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pagedRecapRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-gray-400">
                        No team recap records matching the selected filter.
                      </td>
                    </tr>
                  ) : (
                    pagedRecapRows.map((r) => (
                    <tr
                      key={r.user.id}
                      onClick={() => openStaffHistoryModal(r.user)}
                      className="hover:bg-teal-50/40 transition-colors cursor-pointer group"
                      title={`View work history for ${r.user.name}`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-bold text-gray-900 group-hover:text-[#007A74] transition-colors">{r.user.name}</div>
                        <div className="text-[11px] text-gray-500">
                          {formatRoleDisplay(r.user.role, r.user.jobTitle)}
                        </div>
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
                          {r.onBreakNow ? 'On Break' : r.activeNow ? 'Working' : 'Offline'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold">{formatHoursMin(r.totalWorkSeconds)}</td>
                      <td className="px-4 py-3 font-semibold text-[#007A74] tabular-nums">
                        {formatHoursMin(r.todayRemainingWorkSeconds ?? 0)}
                      </td>
                      <td className="px-4 py-3">
                        {formatHoursMin(r.totalBreakSeconds)}
                        {r.totalOverBreakSeconds > 0 && (
                          <span className="ml-1 text-rose-600 font-bold">
                            (+{Math.ceil(r.totalOverBreakSeconds / 60)}m)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums">
                        {formatHoursMin(r.totalIdleGapSeconds || 0)}
                        {(r.lateReturnMinutes || 0) > 0 && (
                          <span className="ml-1 text-rose-600 font-semibold">
                            (Late +{r.lateReturnMinutes}m)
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
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007A74] group-hover:underline">
                          <span>View</span>
                          <ChevronRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-[#007A74] transition-colors" />
                        </span>
                      </td>
                    </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {totalRecap > 0 && (
              <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100">
                <AdminPagination
                  page={safeRecapPage}
                  limit={recapLimit}
                  total={totalRecap}
                  totalPages={totalRecapPages}
                  itemCount={pagedRecapRows.length}
                  onPageChange={setRecapPage}
                  onLimitChange={(val) => {
                    setRecapLimit(val);
                    setRecapPage(1);
                  }}
                  limitOptions={[10, 20, 50]}
                />
              </div>
            )}
          </div>
          );
        })()}

        {/* TAB 5: C-LEVEL WORK HOUR POLICIES */}
        {tab === 'policies' && isCLevel && (
          <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Work Hour Standards by Role / Division</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Only C-Level can modify daily work hours, break quotas, and weekly targets. The C-Level row can only be modified by the CEO.
              </p>
            </div>

            <div className="space-y-3">
              {policies.map((p, idx) => {
                const lockedForNonCeo = p.roleKey === 'C_LEVEL' && !isCeo;
                return (
                <div key={p.roleKey} className={`border rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end text-xs ${lockedForNonCeo ? 'border-gray-200 bg-gray-50/70' : 'border-gray-200 bg-white'}`}>
                  <div className="md:col-span-2 self-center">
                    <div className="font-bold text-gray-900 flex items-center gap-2 flex-wrap">
                      <span>{p.label}</span>
                      {lockedForNonCeo && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          CEO Only
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">Work / Day (min)</label>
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
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">Break / Day (min)</label>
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
                    <label className="block text-[10px] font-semibold text-gray-500 mb-1">Weekly (min)</label>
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
                      {lockedForNonCeo ? 'Locked' : 'Save'}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STAFF WORK HISTORY MODAL (from Team Recap row click) */}
        {staffHistoryTarget && (() => {
          type StaffDayGroup = {
            workDate: string;
            sessions: any[];
            firstLoginAt: string;
            lastLogoutAt: string | null;
            hasActive: boolean;
            hasForgotLogout: boolean;
            totalNetWorkSeconds: number;
            totalBreakSeconds: number;
            totalOverBreakSeconds: number;
          };

          const dayMap = new Map<string, StaffDayGroup>();
          for (const s of staffHistoryData.sessions) {
            const key = String(s.workDate || '');
            const existing = dayMap.get(key);
            if (!existing) {
              dayMap.set(key, {
                workDate: key,
                sessions: [s],
                firstLoginAt: s.loginAt,
                lastLogoutAt: s.logoutAt || null,
                hasActive: s.status === 'ACTIVE' || !s.logoutAt,
                hasForgotLogout: Boolean(s.forgotLogout),
                totalNetWorkSeconds: Number(s.netWorkSeconds || 0),
                totalBreakSeconds: Number(s.totalBreakSeconds || 0),
                totalOverBreakSeconds: Number(s.overBreakSeconds || 0),
              });
            } else {
              existing.sessions.push(s);
              if (new Date(s.loginAt).getTime() < new Date(existing.firstLoginAt).getTime()) {
                existing.firstLoginAt = s.loginAt;
              }
              if (s.status === 'ACTIVE' || !s.logoutAt) {
                existing.hasActive = true;
                existing.lastLogoutAt = null;
              } else if (!existing.hasActive && s.logoutAt) {
                if (
                  !existing.lastLogoutAt ||
                  new Date(s.logoutAt).getTime() > new Date(existing.lastLogoutAt).getTime()
                ) {
                  existing.lastLogoutAt = s.logoutAt;
                }
              }
              if (s.forgotLogout) existing.hasForgotLogout = true;
              existing.totalNetWorkSeconds += Number(s.netWorkSeconds || 0);
              existing.totalBreakSeconds += Number(s.totalBreakSeconds || 0);
              existing.totalOverBreakSeconds += Number(s.overBreakSeconds || 0);
            }
          }

          const dailyGroups = Array.from(dayMap.values());
          const filteredDaily = dailyGroups.filter((d) => {
            if (staffSessionFromDate && d.workDate < staffSessionFromDate) return false;
            if (staffSessionToDate && d.workDate > staffSessionToDate) return false;
            return true;
          });
          const totalDays = filteredDaily.length;
          const totalDayPages = Math.max(1, Math.ceil(totalDays / staffSessionLimit));
          const safeDayPage = Math.min(staffSessionPage, totalDayPages);
          const pagedDays = filteredDaily.slice((safeDayPage - 1) * staffSessionLimit, safeDayPage * staffSessionLimit);

          const selectedDayGroup = staffSelectedDay ? dayMap.get(staffSelectedDay) || null : null;
          const totalDayDetailSessions = selectedDayGroup ? selectedDayGroup.sessions.length : 0;
          const totalDayDetailPages = Math.max(1, Math.ceil(totalDayDetailSessions / staffDayDetailLimit));
          const safeDayDetailPage = Math.min(staffDayDetailPage, totalDayDetailPages);
          const pagedDayDetailSessions = selectedDayGroup
            ? selectedDayGroup.sessions.slice(
                (safeDayDetailPage - 1) * staffDayDetailLimit,
                safeDayDetailPage * staffDayDetailLimit
              )
            : [];

          const filteredReqs = staffHistoryData.approvals.filter((a) => {
            if (staffReqTypeFilter === 'EARLY_LOGOUT' && a.type !== 'EARLY_LOGOUT') return false;
            if (staffReqTypeFilter === 'OVERTIME' && a.type === 'EARLY_LOGOUT') return false;
            if (staffReqStatusFilter !== 'ALL' && a.status !== staffReqStatusFilter) return false;
            return true;
          });
          const totalReqs = filteredReqs.length;
          const totalReqPages = Math.max(1, Math.ceil(totalReqs / staffReqLimit));
          const safeReqPage = Math.min(staffReqPage, totalReqPages);
          const pagedReqs = filteredReqs.slice((safeReqPage - 1) * staffReqLimit, safeReqPage * staffReqLimit);

          return (
            <div
              onClick={() => setStaffHistoryTarget(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 sm:p-6"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-5xl max-h-[90vh] bg-white border border-gray-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-4 shrink-0 bg-white">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-gray-900">{staffHistoryTarget.name}</h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-[#007A74] text-[11px] font-semibold">
                        {formatRoleDisplay(staffHistoryTarget.role, staffHistoryTarget.jobTitle)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Work sessions, login/logout activity, and overtime/early-logout requests.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStaffHistoryTarget(null)}
                    className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                    aria-label="Close staff history modal"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#F8FAFB] custom-scrollbar">
                  {staffHistoryLoading ? (
                    <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-xs text-gray-400">
                      Loading staff work history...
                    </div>
                  ) : staffHistoryError ? (
                    <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-xs text-rose-700">
                      {staffHistoryError}
                    </div>
                  ) : (
                    <>
                      {/* Work Sessions Card */}
                      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                        {selectedDayGroup ? (
                          <>
                            <div className="px-5 py-3.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => setStaffSelectedDay(null)}
                                  className="px-2.5 py-1 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-semibold text-gray-700 cursor-pointer"
                                >
                                  &larr; Back to Daily Summary
                                </button>
                                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-gray-100 text-gray-800">
                                  {selectedDayGroup.workDate}
                                </span>
                                <span className="text-xs text-gray-500">
                                  Total Work: <strong className="text-gray-800">{formatHoursMin(selectedDayGroup.totalNetWorkSeconds)}</strong>
                                </span>
                              </div>
                              <span className="text-[11px] font-semibold text-gray-500">
                                {totalDayDetailSessions} {totalDayDetailSessions === 1 ? 'session' : 'sessions'}
                              </span>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-gray-50 text-gray-500 uppercase text-[10px]">
                                  <tr>
                                    <th className="px-5 py-3">Date</th>
                                    <th className="px-5 py-3">Login</th>
                                    <th className="px-5 py-3">Logout</th>
                                    <th className="px-5 py-3">Work Duration</th>
                                    <th className="px-5 py-3">Break</th>
                                    <th className="px-5 py-3">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                  {pagedDayDetailSessions.map((s) => (
                                    <tr key={s.id} className="hover:bg-gray-50/70">
                                      <td className="px-5 py-3 font-mono font-semibold text-gray-800">{s.workDate}</td>
                                      <td className="px-5 py-3 text-gray-700 tabular-nums">
                                        {new Date(s.loginAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                                      </td>
                                      <td className="px-5 py-3 text-gray-700 tabular-nums">
                                        {s.logoutAt
                                          ? new Date(s.logoutAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
                                          : 'Active'}
                                      </td>
                                      <td className="px-5 py-3 font-semibold text-gray-900 tabular-nums">{formatHoursMin(s.netWorkSeconds)}</td>
                                      <td className="px-5 py-3 text-gray-700 tabular-nums">
                                        {formatHoursMin(s.totalBreakSeconds)}
                                        {s.overBreakSeconds > 0 && (
                                          <span className="ml-1.5 text-rose-600 font-bold">
                                            (+{Math.ceil(s.overBreakSeconds / 60)}m over)
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-5 py-3">
                                        <span
                                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                            s.forgotLogout
                                              ? 'bg-rose-100 text-rose-700'
                                              : s.status === 'ACTIVE'
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : 'bg-gray-100 text-gray-700'
                                          }`}
                                        >
                                          {s.forgotLogout ? 'Forgot Logout (Auto 00:00)' : s.status}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            {totalDayDetailSessions > 0 && (
                              <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100">
                                <AdminPagination
                                  page={safeDayDetailPage}
                                  limit={staffDayDetailLimit}
                                  total={totalDayDetailSessions}
                                  totalPages={totalDayDetailPages}
                                  itemCount={pagedDayDetailSessions.length}
                                  onPageChange={setStaffDayDetailPage}
                                  onLimitChange={(val) => {
                                    setStaffDayDetailLimit(val);
                                    setStaffDayDetailPage(1);
                                  }}
                                  limitOptions={[5, 10, 20]}
                                />
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <div className="px-5 py-3.5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                              <div>
                                <span className="font-bold text-sm text-gray-900 block">Work Sessions</span>
                                <span className="text-[11px] text-gray-400">Click any day row to view login &amp; logout details</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-medium text-gray-500">From</span>
                                <CustomDatePicker
                                  size="xs"
                                  value={staffSessionFromDate}
                                  onChange={(val) => {
                                    setStaffSessionFromDate(val);
                                    setStaffSessionPage(1);
                                  }}
                                  ariaLabel="Staff Session From Date"
                                  className="w-32"
                                />
                                <span className="text-[11px] font-medium text-gray-500">To</span>
                                <CustomDatePicker
                                  size="xs"
                                  align="right"
                                  value={staffSessionToDate}
                                  onChange={(val) => {
                                    setStaffSessionToDate(val);
                                    setStaffSessionPage(1);
                                  }}
                                  ariaLabel="Staff Session To Date"
                                  className="w-32"
                                />
                                {(staffSessionFromDate || staffSessionToDate) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStaffSessionFromDate('');
                                      setStaffSessionToDate('');
                                      setStaffSessionPage(1);
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-[11px] font-semibold text-gray-600 cursor-pointer"
                                  >
                                    Reset
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-gray-50 text-gray-500 uppercase text-[10px]">
                                  <tr>
                                    <th className="px-4 py-2.5">Date</th>
                                    <th className="px-4 py-2.5">First Login</th>
                                    <th className="px-4 py-2.5">Last Logout</th>
                                    <th className="px-4 py-2.5">Total Work</th>
                                    <th className="px-4 py-2.5">Total Break</th>
                                    <th className="px-4 py-2.5">Status</th>
                                    <th className="px-4 py-2.5 text-right">Sessions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                  {pagedDays.length === 0 ? (
                                    <tr>
                                      <td colSpan={7} className="px-4 py-8 text-center text-gray-400">
                                        {dailyGroups.length === 0
                                          ? 'No work sessions recorded for this staff.'
                                          : 'No work sessions match the selected date range.'}
                                      </td>
                                    </tr>
                                  ) : (
                                    pagedDays.map((day, idx) => {
                                      const nextOlderDay = pagedDays[idx + 1];
                                      const transition = nextOlderDay
                                        ? getScheduleTransitionBetweenDays(
                                            day.workDate,
                                            nextOlderDay.workDate,
                                            staffHistoryData.schedules
                                          )
                                        : null;
                                      return (
                                      <React.Fragment key={day.workDate}>
                                      <tr
                                        onClick={() => {
                                          setStaffSelectedDay(day.workDate);
                                          setStaffDayDetailPage(1);
                                        }}
                                        className="hover:bg-teal-50/40 transition-colors cursor-pointer group"
                                      >
                                        <td className="px-4 py-3 font-mono font-semibold text-gray-900">{day.workDate}</td>
                                        <td className="px-4 py-3 text-gray-700">
                                          {new Date(day.firstLoginAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                                        </td>
                                        <td className="px-4 py-3 text-gray-700">
                                          {day.hasActive || !day.lastLogoutAt
                                            ? 'Active'
                                            : new Date(day.lastLogoutAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                                        </td>
                                        <td className="px-4 py-3 font-semibold text-gray-900">{formatHoursMin(day.totalNetWorkSeconds)}</td>
                                        <td className="px-4 py-3 text-gray-700">
                                          {formatHoursMin(day.totalBreakSeconds)}
                                          {day.totalOverBreakSeconds > 0 && (
                                            <span className="ml-1.5 text-rose-600 font-bold">
                                              (+{Math.ceil(day.totalOverBreakSeconds / 60)}m over)
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-4 py-3">
                                          <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                              day.hasActive
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : day.hasForgotLogout
                                                  ? 'bg-rose-100 text-rose-700'
                                                  : 'bg-gray-100 text-gray-700'
                                            }`}
                                          >
                                            {day.hasActive
                                              ? 'ACTIVE'
                                              : day.hasForgotLogout
                                                ? 'Forgot Logout (Auto 00:00)'
                                                : 'COMPLETED'}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007A74] group-hover:underline">
                                            <span>
                                              {day.sessions.length} {day.sessions.length === 1 ? 'session' : 'sessions'}
                                            </span>
                                            <ChevronRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-[#007A74]" />
                                          </span>
                                        </td>
                                      </tr>
                                      {renderScheduleChangeDividerRow(transition, `staff-${day.workDate}`)}
                                      </React.Fragment>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                            {totalDays > 0 && (
                              <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100">
                                <AdminPagination
                                  page={safeDayPage}
                                  limit={staffSessionLimit}
                                  total={totalDays}
                                  totalPages={totalDayPages}
                                  itemCount={pagedDays.length}
                                  onPageChange={setStaffSessionPage}
                                  onLimitChange={(val) => {
                                    setStaffSessionLimit(val);
                                    setStaffSessionPage(1);
                                  }}
                                  limitOptions={[10, 20, 30]}
                                />
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {/* Overtime & Requests Card */}
                      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                          <span className="font-bold text-sm text-gray-900">Overtime &amp; Requests</span>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <CustomSelect
                              size="xs"
                              value={staffReqTypeFilter}
                              onChange={(val) => {
                                setStaffReqTypeFilter(val as any);
                                setStaffReqPage(1);
                              }}
                              className="w-40"
                              options={[
                                { value: 'ALL', label: 'All Types' },
                                { value: 'EARLY_LOGOUT', label: 'Early Logout' },
                                { value: 'OVERTIME', label: 'Overtime / Excess' },
                              ]}
                            />
                            <CustomSelect
                              size="xs"
                              align="right"
                              value={staffReqStatusFilter}
                              onChange={(val) => {
                                setStaffReqStatusFilter(val as any);
                                setStaffReqPage(1);
                              }}
                              className="w-36"
                              options={[
                                { value: 'ALL', label: 'All Statuses' },
                                { value: 'PENDING', label: 'Pending' },
                                { value: 'APPROVED', label: 'Approved' },
                                { value: 'REJECTED', label: 'Rejected' },
                              ]}
                            />
                          </div>
                        </div>
                        <div className="p-4 space-y-2 text-xs">
                          {pagedReqs.length === 0 ? (
                            <p className="text-gray-400 text-center py-4">
                              {staffHistoryData.approvals.length === 0
                                ? 'No overtime or early logout requests recorded.'
                                : 'No requests match the selected filters.'}
                            </p>
                          ) : (
                            pagedReqs.map((a) => (
                              <div key={a.id} className="border border-gray-200 rounded-lg p-3 flex flex-wrap justify-between gap-2">
                                <div>
                                  <span className="font-bold text-gray-900">
                                    {a.type === 'EARLY_LOGOUT' ? 'Early Logout Request' : `Excess Work Hours (${a.excessMinutes} min)`}
                                  </span>
                                  <span className="ml-2 text-gray-400 font-mono">{a.workDate}</span>
                                  {a.reason && <p className="text-gray-600 mt-0.5">Reason: {a.reason}</p>}
                                  {a.reviewNotes && <p className="text-teal-700 mt-0.5">Manager Note: {a.reviewNotes}</p>}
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
                                      ? 'Excess Work Hours'
                                      : a.status}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                        {totalReqs > 0 && (
                          <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100">
                            <AdminPagination
                              page={safeReqPage}
                              limit={staffReqLimit}
                              total={totalReqs}
                              totalPages={totalReqPages}
                              itemCount={pagedReqs.length}
                              onPageChange={setStaffReqPage}
                              onLimitChange={(val) => {
                                setStaffReqLimit(val);
                                setStaffReqPage(1);
                              }}
                              limitOptions={[10, 20, 30]}
                            />
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
          </div>
        </div>
      </div>

      <BypassRequestModal
        open={bypassModalOpen}
        onClose={() => setBypassModalOpen(false)}
      />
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
