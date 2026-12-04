import { getToken } from './report';

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '/api/proxy';

export type TrashEntityType = 'ALL' | 'MERCHANT' | 'TICKET' | 'REPORT' | 'USER' | 'SOCIAL_POST';

export interface TrashItemDto {
  id: string;
  entityType: string;
  entityId: string;
  title: string;
  subtitle?: string | null;
  deletedByName: string;
  deletedAt: string;
  expiresAt: string;
  daysRemaining: number;
}

function getHeaders(): HeadersInit {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const trashApi = {
  async list(params: {
    entityType?: TrashEntityType;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    items: TrashItemDto[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const qs = new URLSearchParams();
    if (params.entityType && params.entityType !== 'ALL') qs.set('entityType', params.entityType);
    if (params.search) qs.set('search', params.search);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));

    const res = await fetch(`${BASE_URL}/trash?${qs.toString()}`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal memuat daftar Trash');
    }
    return json.data;
  },

  async restore(id: string) {
    const res = await fetch(`${BASE_URL}/trash/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal memulihkan item dari Trash');
    }
    return json.data;
  },

  async permanentDelete(id: string) {
    const res = await fetch(`${BASE_URL}/trash/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getHeaders(),
      credentials: 'include',
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal menghapus permanen item');
    }
    return json.data;
  },
};
