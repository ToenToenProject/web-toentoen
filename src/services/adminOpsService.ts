export interface AdminAuditLogItem {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  entityLabel?: string | null;
  reason?: string | null;
  metadata?: Record<string, any> | null;
  ipAddress?: string | null;
  createdAt: string;
}

export interface InternalNoteItem {
  id: string;
  entityType: 'TICKET' | 'REPORT' | 'APP_ACCOUNT' | 'MERCHANT';
  entityId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AgentScorecardRow {
  agentId: string;
  workerId: string;
  name: string;
  role: string;
  jobTitle: string;
  avatarUrl?: string | null;
  totalHandled: number;
  solvedTickets: number;
  activeTickets: number;
  avgResponseMinutes: number;
  avgResolutionMinutes: number;
  slaBreachCount: number;
  slaComplianceRate: number;
}

export interface CannedResponseItem {
  id: string;
  shortcut: string;
  title: string;
  category: string;
  content: string;
  isActive: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SlaCategoryPolicyItem {
  id: string;
  categoryKey: string;
  categoryLabel: string;
  firstResponseMinutes: number;
  resolutionMinutes: number;
  autoEscalateMinutes: number;
  isActive: boolean;
  updatedAt: string;
}

export interface AppAnnouncementItem {
  id: string;
  title: string;
  body: string;
  targetAudience: 'ALL' | 'CUSTOMERS' | 'OWNERS';
  priority: 'INFO' | 'IMPORTANT' | 'MAINTENANCE';
  startsAt?: string | null;
  endsAt?: string | null;
  isActive: boolean;
  createdByName?: string | null;
  createdAt: string;
}

export interface AutoReplySettings {
  id: string;
  channel: string;
  isEnabled: boolean;
  greetingMessage: string;
  outsideHoursMsg?: string | null;
  operatingStart: string;
  operatingEnd: string;
  isCurrentlyOnline?: boolean;
}

function getAuthHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token && token.startsWith('ey') ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...getAuthHeaders(),
      ...(init?.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export const adminOpsService = {
  // 1. Audit Logs
  listAuditLogs: (params?: {
    action?: string;
    entityType?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.action && params.action !== 'ALL') qs.set('action', params.action);
    if (params?.entityType && params.entityType !== 'ALL') qs.set('entityType', params.entityType);
    if (params?.search) qs.set('search', params.search);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return requestJson<{
      items: AdminAuditLogItem[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>(`/api/proxy/admin/audit-logs?${qs.toString()}`);
  },

  // 2. Internal Notes
  listNotes: (entityType: string, entityId: string) =>
    requestJson<InternalNoteItem[]>(
      `/api/proxy/admin/notes?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`
    ),

  createNote: (payload: {
    entityType: 'TICKET' | 'REPORT' | 'APP_ACCOUNT' | 'MERCHANT';
    entityId: string;
    content: string;
    tags?: string[];
    isPinned?: boolean;
  }) =>
    requestJson<InternalNoteItem>('/api/proxy/admin/notes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  togglePinNote: (id: string, isPinned: boolean) =>
    requestJson<InternalNoteItem>(`/api/proxy/admin/notes/${encodeURIComponent(id)}/pin`, {
      method: 'PATCH',
      body: JSON.stringify({ isPinned }),
    }),

  deleteNote: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/proxy/admin/notes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // 3. CS Agent Scorecard
  getAgentScorecard: (params?: { startDate?: string; endDate?: string }) => {
    const qs = new URLSearchParams();
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    return requestJson<{
      period: { startDate: string; endDate: string };
      agents: AgentScorecardRow[];
    }>(`/api/proxy/admin/agent-scorecard?${qs.toString()}`);
  },

  // 4. Canned Responses
  listCannedResponses: (params?: { category?: string; search?: string; activeOnly?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    if (params?.activeOnly) qs.set('activeOnly', 'true');
    return requestJson<CannedResponseItem[]>(`/api/proxy/admin/canned-responses?${qs.toString()}`);
  },

  createCannedResponse: (payload: {
    shortcut: string;
    title: string;
    category?: string;
    content: string;
    isActive?: boolean;
  }) =>
    requestJson<CannedResponseItem>('/api/proxy/admin/canned-responses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCannedResponse: (
    id: string,
    payload: Partial<{ shortcut: string; title: string; category: string; content: string; isActive: boolean }>
  ) =>
    requestJson<CannedResponseItem>(`/api/proxy/admin/canned-responses/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteCannedResponse: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/proxy/admin/canned-responses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  trackCannedUsage: (id: string) =>
    requestJson<{ tracked: boolean }>(`/api/proxy/admin/canned-responses/${encodeURIComponent(id)}/use`, {
      method: 'POST',
    }),

  // 5. Auto-Reply Settings
  getAutoReplySettings: (channel = 'ALL') =>
    requestJson<AutoReplySettings>(`/api/proxy/auto-reply/settings?channel=${encodeURIComponent(channel)}`),

  updateAutoReplySettings: (payload: Partial<AutoReplySettings>) =>
    requestJson<AutoReplySettings>('/api/proxy/auto-reply/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // 6. SLA Policies
  listSlaPolicies: () => requestJson<SlaCategoryPolicyItem[]>('/api/proxy/admin/sla-policies'),

  upsertSlaPolicy: (payload: {
    categoryKey: string;
    categoryLabel: string;
    firstResponseMinutes: number;
    resolutionMinutes: number;
    autoEscalateMinutes: number;
    isActive?: boolean;
  }) =>
    requestJson<SlaCategoryPolicyItem>('/api/proxy/admin/sla-policies', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  runSlaEscalationCheck: () =>
    requestJson<{ checked: number; escalatedCount: number }>('/api/proxy/admin/sla-policies/check-escalations', {
      method: 'POST',
    }),

  // 7. App Announcements / Broadcasts
  listAnnouncements: (params?: { audience?: string; activeOnly?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.audience && params.audience !== 'ALL') qs.set('audience', params.audience);
    if (params?.activeOnly) qs.set('activeOnly', 'true');
    return requestJson<AppAnnouncementItem[]>(`/api/proxy/admin/announcements?${qs.toString()}`);
  },

  createAnnouncement: (payload: {
    title: string;
    body: string;
    targetAudience: 'ALL' | 'CUSTOMERS' | 'OWNERS';
    priority: 'INFO' | 'IMPORTANT' | 'MAINTENANCE';
    startsAt?: string | null;
    endsAt?: string | null;
    isActive?: boolean;
  }) =>
    requestJson<AppAnnouncementItem>('/api/proxy/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAnnouncement: (
    id: string,
    payload: Partial<{
      title: string;
      body: string;
      targetAudience: 'ALL' | 'CUSTOMERS' | 'OWNERS';
      priority: 'INFO' | 'IMPORTANT' | 'MAINTENANCE';
      startsAt: string | null;
      endsAt: string | null;
      isActive: boolean;
    }>
  ) =>
    requestJson<AppAnnouncementItem>(`/api/proxy/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteAnnouncement: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/proxy/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
