import { getToken } from './report';

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '/api/proxy';

export type MerchantStatus = 'draft' | 'active' | 'suspended' | 'banned' | 'deleted';
export type MerchantTier = 'free' | 'basic' | 'premium';

export interface RegisteredMerchantItem {
  business_id: string;
  account_id: string;
  logo_url?: string | null;
  business_name: string;
  handle?: string | null;
  email?: string | null;
  status: MerchantStatus | string;
  subscription_tier: MerchantTier | string;
  city?: string | null;
  province?: string | null;
  store_type?: string | null;
  phone_contact?: string | null;
  average_rating: number;
  review_count: number;
  is_active: boolean;
  verification_status: string;
  product_count: number;
  created_at: string;
  owner: {
    account_id: string;
    name: string;
    email?: string | null;
    phone?: string | null;
  };
}

export interface RegisteredMerchantDetail extends RegisteredMerchantItem {
  business_details?: string | null;
  address_detail?: string | null;
  whatsapp_contact?: string | null;
  social_instagram?: string | null;
  social_tiktok?: string | null;
  nib?: string | null;
  rejection_reason?: string | null;
  report_count: number;
  updated_at?: string;
  owner: RegisteredMerchantItem['owner'] & {
    status?: string | null;
  };
}

function getHeaders(): HeadersInit {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export const merchantsApi = {
  async list(params: {
    search?: string;
    status?: string;
    tier?: string;
    verificationStatus?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    items: RegisteredMerchantItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.tier && params.tier !== 'all') qs.set('tier', params.tier);
    if (params.verificationStatus && params.verificationStatus !== 'all') {
      qs.set('verificationStatus', params.verificationStatus);
    }
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));

    const res = await fetch(`${BASE_URL}/merchants?${qs.toString()}`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal memuat daftar merchant');
    }
    return json.data;
  },

  async detail(businessId: string): Promise<RegisteredMerchantDetail> {
    const res = await fetch(`${BASE_URL}/merchants/${encodeURIComponent(businessId)}`, {
      headers: getHeaders(),
      credentials: 'include',
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal memuat detail merchant');
    }
    return json.data;
  },

  async updateStatus(
    businessId: string,
    payload: { status: 'active' | 'suspended' | 'banned'; reasonDetail?: string }
  ) {
    const res = await fetch(`${BASE_URL}/merchants/${encodeURIComponent(businessId)}/status`, {
      method: 'PATCH',
      headers: getHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal memperbarui status merchant');
    }
    return json.data;
  },

  async softDelete(businessId: string) {
    const res = await fetch(`${BASE_URL}/merchants/${encodeURIComponent(businessId)}`, {
      method: 'DELETE',
      headers: getHeaders(),
      credentials: 'include',
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Gagal memindahkan merchant ke Trash');
    }
    return json.data;
  },
};
