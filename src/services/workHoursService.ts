const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '/api/proxy';

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token && token.startsWith('ey')) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    credentials: 'include',
    ...init,
    headers: {
      ...getAuthHeaders(),
      ...(init?.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    const err: any = new Error(json.message || 'Request failed.');
    err.code = json.code;
    err.status = res.status;
    throw err;
  }
  return json.data as T;
}

export interface WorkHourPolicy {
  id: string;
  roleKey: string;
  label: string;
  dailyWorkMinutes: number;
  dailyBreakMinutes: number;
  weeklyWorkMinutes: number;
  requiresScheduleApproval: boolean;
  requireLogoutApprovalIfEarly: boolean;
}

export interface WorkScheduleItem {
  id: string;
  userId: string;
  workDate: string;
  plannedStartTime: string;
  plannedEndTime: string;
  isCompanyAssigned: boolean;
  isChangeRequest: boolean;
  changeReason?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  bypassGranted: boolean;
  reviewNotes?: string | null;
  reviewedAt?: string | null;
  user?: { id: string; workerId: string; name: string; role: string; jobTitle?: string | null };
}

export interface WorkApprovalItem {
  id: string;
  type: 'SCHEDULE_RELEASE' | 'WORK_HOUR_EXEMPTION' | 'EARLY_LOGOUT' | 'OVERTIME';
  userId: string;
  sessionId?: string | null;
  workDate: string;
  reason?: string | null;
  proofUrl?: string | null;
  requestedStartTime?: string | null;
  requestedEndTime?: string | null;
  modifiedStartTime?: string | null;
  modifiedEndTime?: string | null;
  requestedExemptionMinutes?: number | null;
  modifiedExemptionMinutes?: number | null;
  returnedAt?: string | null;
  lateReturnMinutes?: number;
  staffRespondedAt?: string | null;
  remainingWorkSeconds?: number;
  excessMinutes: number;
  salesDailyGoalsMet?: boolean | null;
  classification?: 'PENDING' | 'OVERTIME' | 'EXCESS_WORK_HOURS' | null;
  status: 'PENDING' | 'MODIFIED_PENDING_STAFF' | 'APPROVED' | 'REJECTED' | 'DECLINED_BY_STAFF';
  reviewNotes?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  user?: { id: string; workerId: string; name: string; role: string; jobTitle?: string | null };
}

export interface ApprovalHistoryItem {
  id: string;
  category: 'SCHEDULE' | 'SCHEDULE_RELEASE' | 'WORK_HOUR_EXEMPTION' | 'EARLY_LOGOUT' | 'OVERTIME';
  subType: string;
  workDate: string;
  summary: string;
  reason?: string | null;
  proofUrl?: string | null;
  status: 'APPROVED' | 'REJECTED';
  reviewNotes?: string | null;
  reviewedAt: string;
  reviewerName?: string | null;
  reviewerRole?: string | null;
  user: { id: string; workerId: string; name: string; email?: string | null; role: string; jobTitle?: string | null };
}

export interface WorkHoursStatus {
  serverTime: string;
  workDate: string;
  user: { id: string; workerId: string; name: string; role: string; jobTitle?: string | null };
  policy: WorkHourPolicy;
  todaySchedule: WorkScheduleItem | null;
  timerStartsAt?: string | null;
  timerEndsAt?: string | null;
  isWaitingForWorkStart?: boolean;
  canAccessWorkspace: boolean;
  isCLevel: boolean;
  isCeo?: boolean;
  isAdminStaff: boolean;
  isSupervisor: boolean;
  activeSession: { id: string; loginAt: string; status: string } | null;
  activeBreak: { id: string; startedAt: string; elapsedSeconds: number } | null;
  todayNetWorkSeconds: number;
  todayBreakSeconds: number;
  todayIdleGapSeconds?: number;
  todayOverBreakSeconds: number;
  remainingBreakQuotaSeconds: number;
  canStartBreak: boolean;
  dailyTargetSeconds: number;
  effectiveDailyTargetSeconds?: number;
  remainingWorkSeconds?: number;
  approvedExemptionMinutes?: number;
  potentialOvertimeMinutes?: number;
  weeklyNetWorkSeconds: number;
  weeklyTargetSeconds: number;
  canLogoutDirectly?: boolean;
  isEarlyForLogout: boolean;
  activeScheduleRelease?: WorkApprovalItem | null;
  hasApprovedExemption?: boolean;
  todayBypassRequests?: WorkApprovalItem[];
  pendingModifiedRequests?: WorkApprovalItem[];
  shouldAutoLogout?: boolean;
  earlyLogoutRequest: WorkApprovalItem | null;
  todayOvertimeRequest: WorkApprovalItem | null;
  todaySessionCount: number;
}

export const workHoursService = {
  getMyStatus: () => request<WorkHoursStatus>('/work-hours/me/status'),
  getMyHistory: (limit = 30) => request<{ schedules: WorkScheduleItem[]; sessions: any[]; approvals: WorkApprovalItem[] }>(`/work-hours/me/history?limit=${limit}`),
  startBreak: () => request<{ status: WorkHoursStatus }>('/work-hours/break/start', { method: 'POST' }),
  endBreak: () => request<{ status: WorkHoursStatus; overBreakSeconds?: number }>('/work-hours/break/end', { method: 'POST' }),
  requestEarlyLogout: (reason: string) =>
    request<WorkApprovalItem>('/work-hours/early-logout/request', {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  submitSchedule: (payload: {
    workDate: string;
    plannedStartTime: string;
    plannedEndTime?: string;
    isChangeRequest?: boolean;
    changeReason?: string;
  }) =>
    request<WorkScheduleItem>('/work-hours/schedules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  assignSchedule: (payload: {
    targetUserId: string;
    workDate: string;
    plannedStartTime: string;
    plannedEndTime?: string;
    notes?: string;
  }) =>
    request<WorkScheduleItem>('/work-hours/schedules/assign', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  grantBypass: (payload: { targetUserId: string; workDate?: string; notes?: string }) =>
    request<WorkScheduleItem>('/work-hours/schedules/bypass', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getApprovalsQueue: () =>
    request<{
      todayAttendanceOverview?: { working: number; bypassed: number; overtime: number };
      pendingSchedules: WorkScheduleItem[];
      pendingBypassRequests?: WorkApprovalItem[];
      pendingEarlyLogouts: WorkApprovalItem[];
      pendingOvertimes: WorkApprovalItem[];
      forgotLogoutSessions: any[];
      manageableStaff: Array<{ id: string; workerId: string; name: string; role: string; jobTitle?: string | null }>;
      approvalHistory: ApprovalHistoryItem[];
    }>('/work-hours/approvals'),
  uploadBypassProof: async (file: File): Promise<{ proofUrl: string }> => {
    const formData = new FormData();
    formData.append('proof', file);
    const headers: Record<string, string> = {};
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token && token.startsWith('ey')) headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(`${BASE_URL}/work-hours/bypass/proof`, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: formData,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
      throw new Error(json.message || 'Failed to upload proof file.');
    }
    return json.data as { proofUrl: string };
  },
  submitBypassRequest: (payload: {
    type: 'SCHEDULE_RELEASE' | 'WORK_HOUR_EXEMPTION';
    startTime?: string;
    endTime?: string;
    exemptionMinutes?: number;
    reason: string;
    proofUrl?: string;
  }) =>
    request<WorkApprovalItem>('/work-hours/bypass/request', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reviewBypassRequest: (
    id: string,
    payload: {
      action: 'APPROVE' | 'REJECT' | 'MODIFY';
      reviewNotes?: string;
      modifiedStartTime?: string;
      modifiedEndTime?: string;
      modifiedExemptionMinutes?: number;
    }
  ) =>
    request<WorkApprovalItem>(`/work-hours/bypass/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  respondToModifiedBypass: (id: string, decision: 'ACCEPT' | 'DECLINE') =>
    request<WorkApprovalItem>(`/work-hours/bypass/${encodeURIComponent(id)}/respond`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    }),
  reviewSchedule: (id: string, decision: 'APPROVED' | 'REJECTED', notes?: string) =>
    request<WorkScheduleItem>(`/work-hours/schedules/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, notes }),
    }),
  deleteSchedule: (id: string) =>
    request<{ id: string; workDate: string }>(`/work-hours/schedules/${id}`, {
      method: 'DELETE',
    }),
  reviewApproval: (id: string, decision: 'APPROVED' | 'REJECTED', notes?: string) =>
    request<WorkApprovalItem>(`/work-hours/approvals/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, notes }),
    }),
  correctForgotLogout: (sessionId: string, correctedLogoutTime: string, notes: string) =>
    request<any>(`/work-hours/sessions/${sessionId}/correct`, {
      method: 'PATCH',
      body: JSON.stringify({ correctedLogoutTime, notes }),
    }),
  getTeamRecap: (startDate?: string, endDate?: string) => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('startDate', startDate);
    if (endDate) qs.set('endDate', endDate);
    return request<{ startDate: string; endDate: string; rows: any[] }>(`/work-hours/recap?${qs.toString()}`);
  },
  getStaffHistory: (userId: string, params?: { limit?: number; startDate?: string; endDate?: string }) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    const query = qs.toString();
    return request<{
      user: { id: string; workerId: string; name: string; role: string; jobTitle?: string | null };
      schedules: WorkScheduleItem[];
      sessions: any[];
      approvals: WorkApprovalItem[];
    }>(`/work-hours/recap/${encodeURIComponent(userId)}/history${query ? `?${query}` : ''}`);
  },
  getPolicies: () => request<WorkHourPolicy[]>('/work-hours/policies'),
  updatePolicy: (roleKey: string, payload: Partial<WorkHourPolicy>) =>
    request<WorkHourPolicy>(`/work-hours/policies/${encodeURIComponent(roleKey)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
