/**
 * Contact Us Inbox API client (/api/v1/contact)
 * Used by internal operations dashboard (Admin, Supervisor, Sales, CMO).
 */

import { getToken } from './report';

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '/api/proxy';

export type ContactStatus = 'PENDING' | 'IN_PROGRESS' | 'SOLVED' | 'NEW' | 'REPLIED' | 'ARCHIVED';

export interface ContactReplyItem {
  id: string;
  direction: 'INCOMING' | 'OUTGOING' | string;
  senderName: string;
  senderEmail?: string | null;
  subject?: string | null;
  body: string;
  createdAt: string;
}

export interface ContactInboxItem {
  id: string;
  referenceId: string;
  name: string;
  email: string;
  category: string;
  subject: string;
  message: string;
  status: ContactStatus | string;
  handledByName?: string | null;
  internalNote?: string | null;
  repliedAt?: string | null;
  createdAt: string;
  replies?: ContactReplyItem[];
  assignment?: any;
  pending_transfer?: any;
  is_taken_over_readonly?: boolean;
  taken_over_badge?: string | null;
  can_reply?: boolean;
  can_claim?: boolean;
  can_transfer?: boolean;
  can_take_over?: boolean;
}

export interface ContactInboxStats {
  total: number;
  pending: number;
  new: number;
  inProgress: number;
  solved: number;
  replied: number;
}

export interface ContactListParams {
  status?: ContactStatus | 'ALL';
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecord = Record<string, any>;

const getHeaders = () => {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

async function handleResponse(res: Response, label: string) {
  let body: AnyRecord | null = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    const msg = (body && (body.message || body.error)) || `${label} Error: ${res.status}`;
    throw new Error(typeof msg === 'string' ? msg : `${label} Error: ${res.status}`);
  }
  return body;
}

export const contactAdminApi = {
  async getContacts(params: ContactListParams = {}) {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params.search && params.search.trim()) qs.set('search', params.search.trim());
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));

    const query = qs.toString();
    const res = await fetch(`${BASE_URL}/contact${query ? `?${query}` : ''}`, {
      method: 'GET',
      headers: getHeaders(),
      credentials: 'include',
    });

    const body = await handleResponse(res, 'Contact Inbox');
    const data = body?.data || {};
    const items: ContactInboxItem[] = Array.isArray(data.items)
      ? data.items
      : Array.isArray(data)
        ? data
        : [];
    const stats: ContactInboxStats = {
      total: Number(data.stats?.total ?? items.length),
      pending: Number(data.stats?.pending ?? data.stats?.new ?? 0),
      new: Number(data.stats?.pending ?? data.stats?.new ?? 0),
      inProgress: Number(data.stats?.inProgress ?? 0),
      solved: Number(data.stats?.solved ?? data.stats?.replied ?? 0),
      replied: Number(data.stats?.solved ?? data.stats?.replied ?? 0),
    };
    const pagination = data.pagination || {};

    return {
      items,
      stats,
      page: Number(pagination.page ?? params.page ?? 1),
      limit: Number(pagination.limit ?? params.limit ?? 20),
      totalItems: pagination.totalItems != null ? Number(pagination.totalItems) : items.length,
      totalPages: pagination.totalPages != null ? Number(pagination.totalPages) : 1,
    };
  },

  async updateContactStatus(
    idOrRef: string,
    payload: { status: ContactStatus; internalNote?: string }
  ) {
    const res = await fetch(`${BASE_URL}/contact/${encodeURIComponent(idOrRef)}/status`, {
      method: 'PATCH',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleResponse(res, 'Update Contact Status');
  },

  async replyToContact(
    idOrRef: string,
    payload: { message: string; subject?: string }
  ) {
    const res = await fetch(`${BASE_URL}/contact/${encodeURIComponent(idOrRef)}/reply`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleResponse(res, 'Reply Contact');
  },

  async syncInbox() {
    const res = await fetch(`${BASE_URL}/contact/sync-inbox`, {
      method: 'POST',
      headers: getHeaders(),
      credentials: 'include',
    });
    return handleResponse(res, 'Sync Email Inbox');
  },
};
