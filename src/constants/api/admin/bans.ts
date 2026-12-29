import { getToken } from './report';

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '/api/proxy';

export type BanEntityType = 'ACCOUNT' | 'MERCHANT';
export type BanSource = 'AUTO_SUSPEND_3' | 'AUTO_SUSPEND_4' | 'MANUAL_C_LEVEL' | 'OWNER_BAN_CASCADE';

export interface BannedEntryDto {
  id: string;
  entityType: BanEntityType;
  entityId: string;
  ownerAccountId?: string | null;
  title: string;
  subtitle?: string | null;
  banSource: BanSource | string;
  banReason: string;
  bannedByName: string;
  bannedAt: string;
  scheduledDeleteAt: string;
  daysRemaining: number;
  pendingUnbanRequest: {
    id: string;
    requestedByName: string;
    requestedByRole: string;
    reason: string;
    createdAt: string;
  } | null;
  latestUnbanRequest: {
    id: string;
    status: string;
    requestedByName: string;
    reason: string;
    reviewedByName?: string | null;
    reviewNote?: string | null;
    reviewedAt?: string | null;
    createdAt: string;
  } | null;
}

function getHeaders(): HeadersInit {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const bansApi = {
  async list(params: {
    entityType: BanEntityType;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    items: BannedEntryDto[];
    counts: { accounts: number; merchants: number; pendingUnbanRequests: number };
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const qs = new URLSearchParams();
    qs.set('entityType', params.entityType);
    if (params.search) qs.set('search', params.search);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));

    const res = await fetch(`${BASE_URL}/bans?${qs.toString()}`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal memuat daftar ban');
    }
    return json.data;
  },

  async requestUnban(bannedEntryId: string, reason: string) {
    const res = await fetch(`${BASE_URL}/bans/${encodeURIComponent(bannedEntryId)}/unban-request`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ reason }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal mengajukan permohonan unban');
    }
    return json.data;
  },

  async unban(bannedEntryId: string, reviewNote?: string) {
    const res = await fetch(`${BASE_URL}/bans/${encodeURIComponent(bannedEntryId)}/unban`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ reviewNote: reviewNote || undefined }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal mencabut status ban');
    }
    return json.data;
  },

  async rejectRequest(requestId: string, reviewNote: string) {
    const res = await fetch(`${BASE_URL}/bans/requests/${encodeURIComponent(requestId)}/reject`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify({ reviewNote }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal menolak permohonan unban');
    }
    return json.data;
  },
};
