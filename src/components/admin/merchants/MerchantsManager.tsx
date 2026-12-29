"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  merchantsApi,
  type RegisteredMerchantDetail,
  type RegisteredMerchantItem,
} from '@/constants/api/admin/merchants';
import {
  ADMIN_TABLE_CLASSES,
  AdminPagination,
  AdminTableContainer,
} from '@/components/admin/ui/AdminTable';
import { KycTableRowSkeleton } from '@/components/ui/Skeleton';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { usePermission } from '@/hooks/usePermission';
import {
  MerchantMediaDetailModal,
  type MerchantMediaModalTarget,
} from '@/components/admin/merchants/MerchantMediaDetailModal';

interface MerchantsManagerProps {
  readOnly?: boolean;
}

const STATUS_DOT: Record<string, { label: string; dotClass: string }> = {
  active: { label: 'Active', dotClass: 'bg-emerald-500' },
  draft: { label: 'Draft', dotClass: 'bg-gray-400' },
  suspended: { label: 'Suspended', dotClass: 'bg-amber-500' },
  banned: { label: 'Banned', dotClass: 'bg-rose-500' },
};

const TIER_LABEL: Record<string, string> = {
  premium: 'Premium',
  basic: 'Basic',
  free: 'Free',
};

function formatDate(v?: string) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function MerchantsManager({ readOnly = false }: MerchantsManagerProps) {
  const { isCLevel } = usePermission();
  const isCLevelUser = isCLevel();
  const [status, setStatus] = useState('all');
  const [tier, setTier] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [items, setItems] = useState<RegisteredMerchantItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const searchParams = useSearchParams();
  const qpBusinessId = searchParams.get('businessId');
  const qpTab = searchParams.get('tab') as 'overview' | 'products' | 'posts' | 'reviews' | 'reports' | null;
  const qpPostId = searchParams.get('postId');
  const qpProductId = searchParams.get('productId');
  const qpReviewId = searchParams.get('reviewId');
  const qpCommentId = searchParams.get('commentId');
  const lastDeepLinkRef = useRef<string>('');

  const [detail, setDetail] = useState<RegisteredMerchantDetail | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'products' | 'posts' | 'reviews' | 'reports'>('overview');
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [mediaModal, setMediaModal] = useState<MerchantMediaModalTarget | null>(null);
  const [highlightCommentId, setHighlightCommentId] = useState<string | null>(null);
  const [highlightReviewId, setHighlightReviewId] = useState<string | null>(null);
  const [deepLinkNotice, setDeepLinkNotice] = useState<string | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [reasonDetail, setReasonDetail] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadMerchants = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await merchantsApi.list({
        search: search || undefined,
        status,
        tier,
        page,
        limit,
      });
      setItems(res.items || []);
      setTotal(res.pagination?.total ?? 0);
      setTotalPages(res.pagination?.totalPages ?? 1);
    } catch (err: any) {
      setError(err?.message || 'Failed to load merchant list');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [search, status, tier, page, limit]);

  useEffect(() => {
    loadMerchants();
  }, [loadMerchants]);

  useEffect(() => {
    if (!qpBusinessId) return;
    const key = `${qpBusinessId}|${qpTab || ''}|${qpPostId || ''}|${qpProductId || ''}|${qpReviewId || ''}|${qpCommentId || ''}`;
    if (lastDeepLinkRef.current === key) return;
    lastDeepLinkRef.current = key;

    let active = true;
    const validTabs = ['overview', 'products', 'posts', 'reviews', 'reports'] as const;
    const nextTab = qpTab && validTabs.includes(qpTab) ? qpTab : 'overview';

    setLoadingDetail(true);
    setDeepLinkNotice(null);
    setHighlightCommentId(qpCommentId || null);
    setHighlightReviewId(qpReviewId || null);
    setMediaModal(null);
    setReasonDetail('');
    setReasonError(null);

    merchantsApi
      .detail(qpBusinessId)
      .then((d) => {
        if (!active) return;
        setDetail(d);
        setDetailTab(nextTab);

        if (qpPostId) {
          const foundPost = (d.posts || []).find((p) => p.post_id === qpPostId);
          if (foundPost) {
            setDetailTab('posts');
            setMediaModal({ type: 'post', item: foundPost });
          } else {
            setDetailTab('posts');
            setDeepLinkNotice('The reported post was not found (it may have been deleted).');
          }
        } else if (qpProductId) {
          const foundProduct = (d.products || []).find((p) => p.product_id === qpProductId);
          if (foundProduct) {
            setDetailTab('products');
            setMediaModal({ type: 'product', item: foundProduct });
          } else {
            setDetailTab('products');
            setDeepLinkNotice('The reported product was not found (it may have been deleted).');
          }
        } else if (qpReviewId) {
          setDetailTab('reviews');
          const foundReview = (d.reviews || []).find((r) => r.review_id === qpReviewId);
          if (foundReview) {
            setTimeout(() => {
              const el = document.getElementById(`merchant-review-${qpReviewId}`);
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 150);
          } else {
            setDeepLinkNotice('The reported review was not found (it may have been deleted).');
          }
        }
      })
      .catch((err: any) => {
        if (active) alert(err?.message || 'Failed to load reported merchant details');
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });

    return () => {
      active = false;
    };
  }, [qpBusinessId, qpTab, qpPostId, qpProductId, qpReviewId, qpCommentId]);

  const handleOpenDetail = async (businessId: string) => {
    setLoadingDetail(true);
    setDetailTab('overview');
    setMediaModal(null);
    setHighlightCommentId(null);
    setHighlightReviewId(null);
    setDeepLinkNotice(null);
    setReasonDetail('');
    setReasonError(null);
    try {
      const d = await merchantsApi.detail(businessId);
      setDetail(d);
    } catch (err: any) {
      alert(err?.message || 'Failed to load merchant details');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleUpdateStatus = async (nextStatus: 'active' | 'suspended' | 'banned') => {
    if (!detail || updatingStatus || readOnly) return;
    const trimmedReason = reasonDetail.trim();
    if (!trimmedReason) {
      setReasonError('A reason is required before changing merchant status.');
      return;
    }
    setReasonError(null);
    setUpdatingStatus(true);
    try {
      await merchantsApi.updateStatus(detail.business_id, {
        status: nextStatus,
        reasonDetail: trimmedReason,
      });
      setDetail((prev) => (prev ? { ...prev, status: nextStatus, is_active: nextStatus === 'active' } : prev));
      setReasonDetail('');
      await loadMerchants();
    } catch (err: any) {
      alert(err?.message || 'Failed to update merchant status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleMoveToTrash = async () => {
    if (!detail || updatingStatus || readOnly) return;
    if (!confirm(`Move "${detail.business_name}" to Trash? (Kept for 30 days and can be restored.)`)) return;
    setUpdatingStatus(true);
    try {
      await merchantsApi.softDelete(detail.business_id);
      setDetail(null);
      await loadMerchants();
    } catch (err: any) {
      alert(err?.message || 'Failed to move merchant to Trash');
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters Bar */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
          className="flex items-center gap-2 flex-1 min-w-[240px] max-w-md"
        >
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search merchant name, handle, city, or owner..."
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
          />
          <button
            type="submit"
            className="px-3.5 py-2 bg-[#007A74] hover:bg-[#00615c] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer shrink-0"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <CustomSelect
            size="sm"
            className="min-w-[145px]"
            value={status}
            onChange={(val) => {
              setStatus(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'active', label: 'Active', dotClass: 'bg-emerald-500' },
              { value: 'draft', label: 'Draft', dotClass: 'bg-gray-400' },
              { value: 'suspended', label: 'Suspended', dotClass: 'bg-amber-500' },
              { value: 'banned', label: 'Banned', dotClass: 'bg-rose-500' },
            ]}
          />

          <CustomSelect
            size="sm"
            className="min-w-[140px]"
            value={tier}
            onChange={(val) => {
              setTier(val);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All Plans' },
              { value: 'free', label: 'Free' },
              { value: 'basic', label: 'Basic' },
              { value: 'premium', label: 'Premium' },
            ]}
          />
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Merchants Table */}
      <AdminTableContainer
        footer={
          <AdminPagination
            page={page}
            limit={limit}
            total={total}
            totalPages={totalPages}
            itemCount={items.length}
            loading={loading}
            onPageChange={setPage}
            onLimitChange={(sz: number) => {
              setLimit(sz);
              setPage(1);
            }}
          />
        }
      >
        <table className={ADMIN_TABLE_CLASSES.table}>
            <thead className={ADMIN_TABLE_CLASSES.thead}>
              <tr>
                <th className="px-4 py-3">Merchant</th>
                <th className="px-3 py-3">Owner</th>
                <th className="px-3 py-3">Location</th>
                <th className="px-3 py-3">Plan</th>
                <th className="px-3 py-3">Products</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Registered</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_CLASSES.tbody}>
              {loading ? (
                <KycTableRowSkeleton count={8} />
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-gray-400">
                    No registered merchants match the selected filters.
                  </td>
                </tr>
              ) : (
                items.map((m) => (
                  <tr
                    key={m.business_id}
                    onClick={() => handleOpenDetail(m.business_id)}
                    className="hover:bg-teal-50/35 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={m.logo_url || '/assets/avatars/starter-photo-profile.jpg'}
                          alt={m.business_name}
                          onError={(e) => {
                            e.currentTarget.src = '/assets/avatars/starter-photo-profile.jpg';
                          }}
                          className="w-8 h-8 rounded-lg object-cover border border-gray-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-gray-900 truncate max-w-[180px]">
                            {m.business_name}
                          </div>
                          <div className="text-[10px] text-gray-500 truncate">
                            @{m.handle || m.business_id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-xs font-medium text-gray-800 truncate max-w-[140px]">
                        {m.owner?.name || '-'}
                      </div>
                      <div className="text-[10px] text-gray-500 truncate max-w-[160px]">
                        {m.owner?.email || m.owner?.phone || '-'}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-600">
                      {m.city || m.province ? `${m.city || ''}${m.city && m.province ? ', ' : ''}${m.province || ''}` : '-'}
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-gray-100 text-gray-700">
                        {TIER_LABEL[m.subscription_tier] || m.subscription_tier || 'Free'}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-700 font-medium tabular-nums">
                      {m.product_count}
                    </td>
                    <td className="px-3 py-3">
                      {(() => {
                        const st = STATUS_DOT[m.status] || { label: m.status || '-', dotClass: 'bg-gray-400' };
                        return (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-700">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${st.dotClass}`} />
                            {st.label}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap tabular-nums">
                      {formatDate(m.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenDetail(m.business_id);
                        }}
                        className={ADMIN_TABLE_CLASSES.actionBtn}
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
      </AdminTableContainer>

      {/* Detail & Content Inspection Modal */}
      {(detail || loadingDetail) && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
          onClick={() => !loadingDetail && setDetail(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-4xl w-full h-[82vh] max-h-[760px] flex flex-col shadow-2xl border border-gray-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {loadingDetail ? (
              <div className="flex-1 flex items-center justify-center text-sm text-gray-500">
                Loading merchant details...
              </div>
            ) : detail ? (
              <>
                {/* Modal Header */}
                <div className="px-5 py-4 border-b border-gray-200/80 flex items-center justify-between gap-3 shrink-0 bg-white">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={detail.logo_url || '/assets/avatars/starter-photo-profile.jpg'}
                      alt={detail.business_name}
                      className="w-12 h-12 rounded-xl object-cover border border-gray-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-gray-900 truncate">
                          {detail.business_name}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-gray-100 text-gray-700">
                          {detail.subscription_tier}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize bg-teal-50 text-teal-700 border border-teal-200">
                          {detail.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 truncate">
                        @{detail.handle || detail.business_id} • {detail.store_type || 'Merchant'} • ★ {detail.average_rating.toFixed(1)} ({detail.review_count} reviews)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDetail(null);
                      setMediaModal(null);
                    }}
                    className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl text-sm font-bold cursor-pointer shrink-0"
                  >
                    ✕
                  </button>
                </div>

                {/* Tab Bar */}
                <div className="px-5 pt-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center gap-1 overflow-x-auto shrink-0">
                  {[
                    { key: 'overview' as const, label: 'Overview', count: null },
                    { key: 'products' as const, label: 'Products', count: detail.products?.length ?? detail.product_count ?? 0 },
                    { key: 'posts' as const, label: 'Posts', count: detail.posts?.length ?? detail.post_count ?? 0 },
                    { key: 'reviews' as const, label: 'Reviews', count: detail.reviews?.length ?? detail.review_count ?? 0 },
                    { key: 'reports' as const, label: 'Reports', count: detail.reports?.length ?? detail.report_count ?? 0 },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setDetailTab(tab.key);
                        setMediaModal(null);
                      }}
                      className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                        detailTab === tab.key
                          ? 'border-[#00A896] text-[#00A896] bg-white rounded-t-lg'
                          : 'border-transparent text-gray-500 hover:text-gray-800'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.count !== null && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                            detailTab === tab.key
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-gray-200 text-gray-600'
                          }`}
                        >
                          {tab.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Tab Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F9FAFB]">
                  {detailTab === 'overview' && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                        <div className="bg-white border border-gray-200/80 rounded-xl p-3">
                          <span className="text-gray-400 block mb-0.5">Owner</span>
                          <span className="font-semibold text-gray-900 block">{detail.owner?.name}</span>
                          <span className="text-[11px] text-gray-500 block break-all">
                            {detail.owner?.email || detail.owner?.phone || '-'}
                          </span>
                        </div>
                        <div className="bg-white border border-gray-200/80 rounded-xl p-3">
                          <span className="text-gray-400 block mb-0.5">Store Contact</span>
                          <span className="font-semibold text-gray-900 block">{detail.phone_contact || '-'}</span>
                          <span className="text-[11px] text-gray-500 block">WA: {detail.whatsapp_contact || '-'}</span>
                        </div>
                        <div className="bg-white border border-gray-200/80 rounded-xl p-3">
                          <span className="text-gray-400 block mb-0.5">Location &amp; Verification</span>
                          <span className="font-semibold text-gray-900 block">
                            {[detail.city, detail.province].filter(Boolean).join(', ') || '-'}
                          </span>
                          <span className="text-[11px] text-gray-500 capitalize">
                            KYC: {detail.verification_status} {detail.nib ? `• NIB: ${detail.nib}` : ''}
                          </span>
                        </div>
                        <div className="bg-white border border-gray-200/80 rounded-xl p-3">
                          <span className="text-gray-400 block mb-0.5">Content Summary</span>
                          <span className="font-semibold text-gray-900 block">
                            {detail.products?.length ?? detail.product_count} Products • {detail.posts?.length ?? 0} Posts
                          </span>
                          <span className="text-[11px] text-gray-500 block">
                            {detail.reviews?.length ?? detail.review_count} Reviews • {detail.reports?.length ?? detail.report_count} Reports
                          </span>
                        </div>
                        <div className="bg-white border border-gray-200/80 rounded-xl p-3">
                          <span className="text-gray-400 block mb-0.5">Social Media</span>
                          <span className="text-[11px] text-gray-700 block truncate">IG: {detail.social_instagram || '-'}</span>
                          <span className="text-[11px] text-gray-700 block truncate">TikTok: {detail.social_tiktok || '-'}</span>
                        </div>
                        <div className="bg-white border border-gray-200/80 rounded-xl p-3">
                          <span className="text-gray-400 block mb-0.5">Registered</span>
                          <span className="font-semibold text-gray-900 block">{formatDate(detail.created_at)}</span>
                          <span className="text-[11px] text-gray-500 block font-mono">{detail.business_id}</span>
                        </div>
                      </div>

                      {detail.address_detail && (
                        <div className="bg-white border border-gray-200/80 rounded-xl p-3.5 text-xs">
                          <span className="text-gray-400 block mb-1">Full Address</span>
                          <p className="text-gray-800">{detail.address_detail}</p>
                        </div>
                      )}

                      {detail.business_details && (
                        <div className="bg-white border border-gray-200/80 rounded-xl p-3.5 text-xs">
                          <span className="text-gray-400 block mb-1">Store Description</span>
                          <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">{detail.business_details}</p>
                        </div>
                      )}

                      {!readOnly && (
                        <div className="bg-white border border-gray-200/80 rounded-xl p-4 space-y-2.5">
                          <label className="text-xs font-semibold text-gray-700 block">
                            Change Status &amp; Reason <span className="text-rose-500">*</span>
                          </label>
                          <div>
                            <input
                              type="text"
                              required
                              value={reasonDetail}
                              onChange={(e) => {
                                setReasonDetail(e.target.value);
                                if (reasonError && e.target.value.trim()) setReasonError(null);
                              }}
                              placeholder="Enter reason for merchant status change..."
                              className={`w-full px-3 py-2 text-xs border rounded-lg focus:outline-none ${
                                reasonError
                                  ? 'border-rose-400 focus:border-rose-500'
                                  : 'border-gray-200 focus:border-teal-500'
                              }`}
                            />
                            {reasonError && (
                              <p className="mt-1 text-[11px] font-medium text-rose-600">{reasonError}</p>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {detail.status !== 'active' && (detail.status !== 'banned' || isCLevelUser) && (
                              <button
                                type="button"
                                disabled={updatingStatus}
                                onClick={() => handleUpdateStatus('active')}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
                              >
                                {detail.status === 'banned' ? 'Lift Ban & Activate' : 'Activate'}
                              </button>
                            )}
                            {detail.status !== 'suspended' && detail.status !== 'banned' && (
                              <button
                                type="button"
                                disabled={updatingStatus}
                                onClick={() => handleUpdateStatus('suspended')}
                                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
                              >
                                Suspend
                              </button>
                            )}
                            {detail.status !== 'banned' && isCLevelUser && (
                              <button
                                type="button"
                                disabled={updatingStatus}
                                onClick={() => handleUpdateStatus('banned')}
                                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
                              >
                                Permanent Ban
                              </button>
                            )}
                            {detail.status === 'banned' && !isCLevelUser && (
                              <p className="text-[11px] text-amber-700">
                                This merchant is currently banned. Submit an unban request via the <strong>Banned</strong> menu.
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {detailTab === 'products' && (
                    <div className="h-full space-y-3">
                      {deepLinkNotice && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 font-medium">
                          {deepLinkNotice}
                        </div>
                      )}
                      {mediaModal?.type === 'product' ? (
                        <MerchantMediaDetailModal
                          merchant={detail}
                          target={mediaModal}
                          highlightCommentId={highlightCommentId}
                          onClose={() => setMediaModal(null)}
                        />
                      ) : !detail.products || detail.products.length === 0 ? (
                        <div className="h-full min-h-[260px] bg-white border border-dashed border-gray-200 rounded-xl p-10 flex items-center justify-center text-xs text-gray-400">
                          This merchant has no products yet.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {detail.products.map((p) => (
                            <div
                              key={p.product_id}
                              role="button"
                              tabIndex={0}
                              onClick={() => setMediaModal({ type: 'product', item: p })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setMediaModal({ type: 'product', item: p });
                                }
                              }}
                              className="bg-white border border-gray-200/80 rounded-xl p-3 flex gap-3 shadow-2xs cursor-pointer hover:border-teal-300 hover:shadow-sm transition-all text-left"
                            >
                              {p.images?.[0] ? (
                                <div className="w-18 h-18 rounded-lg overflow-hidden border border-gray-200 shrink-0">
                                  <img
                                    src={p.images[0]}
                                    alt={p.product_name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              ) : (
                                <div className="w-18 h-18 rounded-lg bg-gray-100 border border-gray-200 shrink-0 flex items-center justify-center text-[10px] text-gray-400">
                                  No Img
                                </div>
                              )}
                              <div className="min-w-0 flex-1 text-xs space-y-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="font-bold text-gray-900 line-clamp-1">{p.product_name}</p>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                      p.is_deleted
                                        ? 'bg-rose-100 text-rose-700'
                                        : p.is_active
                                          ? 'bg-emerald-100 text-emerald-700'
                                          : 'bg-gray-100 text-gray-600'
                                    }`}
                                  >
                                    {p.is_deleted ? 'Deleted' : p.is_active ? 'Active' : 'Inactive'}
                                  </span>
                                </div>
                                <p className="font-semibold text-teal-700">
                                  Rp {p.price.toLocaleString('id-ID')}
                                  {p.discount > 0 && (
                                    <span className="ml-1.5 text-[10px] text-amber-600 font-medium">
                                      ({p.discount}% off)
                                    </span>
                                  )}
                                </p>
                                {p.product_description && (
                                  <p className="text-[11px] text-gray-500 line-clamp-2">{p.product_description}</p>
                                )}
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-gray-400 pt-0.5">
                                  <span>Stock: {p.stock_quantity != null ? p.stock_quantity : p.stock_type || '-'}</span>
                                  <span>• Sold: {p.sold_count}</span>
                                  <span>• Views: {p.view_count}</span>
                                  <span>• ★ {p.average_rating.toFixed(1)}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {detailTab === 'posts' && (
                    <div className="h-full space-y-3">
                      {deepLinkNotice && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 font-medium">
                          {deepLinkNotice}
                        </div>
                      )}
                      {mediaModal?.type === 'post' ? (
                        <MerchantMediaDetailModal
                          merchant={detail}
                          target={mediaModal}
                          highlightCommentId={highlightCommentId}
                          onClose={() => setMediaModal(null)}
                        />
                      ) : !detail.posts || detail.posts.length === 0 ? (
                        <div className="h-full min-h-[260px] bg-white border border-dashed border-gray-200 rounded-xl p-10 flex items-center justify-center text-xs text-gray-400">
                          This merchant has no posts yet.
                        </div>
                      ) : (
                        detail.posts.map((post) => (
                          <div
                            key={post.post_id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setMediaModal({ type: 'post', item: post })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setMediaModal({ type: 'post', item: post });
                              }
                            }}
                            className="bg-white border border-gray-200/80 rounded-xl p-4 space-y-2.5 text-xs shadow-2xs cursor-pointer hover:border-teal-300 hover:shadow-sm transition-all"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                                  {post.post_id}
                                </span>
                                {post.is_promotion && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                    Promotion
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-gray-400">{formatDate(post.created_at)}</span>
                            </div>
                            <p className="text-gray-800 whitespace-pre-wrap leading-relaxed line-clamp-3">
                              {post.content || '(No caption)'}
                            </p>
                            {((post.images && post.images.length > 0) || post.video_url) && (
                              <div className="flex flex-wrap gap-2">
                                {(post.images || []).map((url, idx) => (
                                  <div
                                    key={idx}
                                    className="w-20 h-20 rounded-lg overflow-hidden border border-gray-200"
                                  >
                                    <img src={url} alt={`Post ${idx + 1}`} className="w-full h-full object-cover" />
                                  </div>
                                ))}
                                {post.video_url && (
                                  <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-gray-200 bg-neutral-900">
                                    <video
                                      src={`${post.video_url}#t=0.1`}
                                      muted
                                      playsInline
                                      preload="metadata"
                                      className="w-full h-full object-cover opacity-90"
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                                      <span className="w-7 h-7 rounded-full bg-black/65 text-white flex items-center justify-center text-[11px] pl-0.5 shadow">
                                        ▶
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                            <div className="text-[11px] text-gray-400 pt-1 border-t border-gray-100 flex items-center gap-3">
                              <span>{post.like_count} Likes</span>
                              <span>• {post.comment_count} Comments</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {detailTab === 'reviews' && (
                    <div className="h-full space-y-3">
                      {deepLinkNotice && (
                        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 font-medium">
                          {deepLinkNotice}
                        </div>
                      )}
                      {!detail.reviews || detail.reviews.length === 0 ? (
                        <div className="h-full min-h-[260px] bg-white border border-dashed border-gray-200 rounded-xl p-10 flex items-center justify-center text-xs text-gray-400">
                          No reviews yet for this merchant or its products.
                        </div>
                      ) : (
                        detail.reviews.map((rv) => {
                          const isHighlighted = Boolean(highlightReviewId && rv.review_id === highlightReviewId);
                          return (
                          <div
                            key={rv.review_id}
                            id={`merchant-review-${rv.review_id}`}
                            className={`rounded-xl p-4 space-y-2 text-xs shadow-2xs border ${
                              isHighlighted
                                ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-200'
                                : 'bg-white border-gray-200/80'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-bold text-gray-900 truncate">{rv.reviewer_name}</span>
                                <span className="text-amber-500 font-bold">★ {rv.rating}</span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-gray-100 text-gray-600">
                                  {rv.review_type === 'product'
                                    ? `Product: ${rv.product_name || rv.product_id}`
                                    : 'Store Review'}
                                </span>
                                {isHighlighted && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                                    Reported
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-gray-400 shrink-0">{formatDate(rv.created_at)}</span>
                            </div>
                            <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">{rv.comment || '-'}</p>
                            {rv.images && rv.images.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {rv.images.map((url, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setPreviewImg(url)}
                                    className="w-16 h-16 rounded-lg overflow-hidden border border-gray-200 hover:border-teal-400 cursor-pointer"
                                  >
                                    <img src={url} alt={`Review ${idx + 1}`} className="w-full h-full object-cover" />
                                  </button>
                                ))}
                              </div>
                            )}
                            {rv.reply_comment && (
                              <div className="bg-teal-50/70 border border-teal-200/70 rounded-lg p-2.5 text-[11px] text-gray-700">
                                <span className="font-semibold text-teal-800 block mb-0.5">Merchant Reply:</span>
                                {rv.reply_comment}
                              </div>
                            )}
                          </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {detailTab === 'reports' && (
                    <div className="h-full space-y-3">
                      {!detail.reports || detail.reports.length === 0 ? (
                        <div className="h-full min-h-[260px] bg-white border border-dashed border-gray-200 rounded-xl p-10 flex items-center justify-center text-xs text-gray-400">
                          No report history for this merchant.
                        </div>
                      ) : (
                        detail.reports.map((rp) => (
                          <div
                            key={rp.report_id}
                            className="bg-white border border-gray-200/80 rounded-xl p-4 space-y-2 text-xs shadow-2xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] font-semibold bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded">
                                  {rp.report_id}
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase bg-amber-50 text-amber-800 border border-amber-200">
                                  {rp.target_type}
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-gray-100 text-gray-700">
                                  {rp.status}
                                </span>
                              </div>
                              <span className="text-[11px] text-gray-400">{formatDate(rp.created_at)}</span>
                            </div>
                            <p className="font-semibold text-gray-900">Reason: {rp.reason}</p>
                            {rp.description && (
                              <p className="text-gray-700 whitespace-pre-wrap">{rp.description}</p>
                            )}
                            <p className="text-[11px] text-gray-500">Reporter: {rp.reporter_name}</p>
                            {rp.admin_note && (
                              <div className="bg-teal-50/70 border border-teal-200/70 rounded-lg p-2.5 text-[11px] text-gray-700 whitespace-pre-wrap">
                                <span className="font-semibold text-teal-800 block mb-0.5">Handling Note:</span>
                                {rp.admin_note}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Image Preview Modal */}
      {previewImg && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <div className="relative max-w-3xl max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImg(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-gray-800 font-bold text-sm shadow-lg cursor-pointer"
            >
              ✕
            </button>
            <img
              src={previewImg}
              alt="Preview"
              className="max-h-[82vh] max-w-full rounded-xl object-contain bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
