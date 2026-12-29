"use client";

import React, { useEffect, useState } from 'react';
import {
  merchantsApi,
  type RegisteredMerchantDetail,
} from '@/constants/api/admin/merchants';
import { usePermission } from '@/hooks/usePermission';
import {
  MerchantMediaDetailModal,
  type MerchantMediaModalTarget,
} from '@/components/admin/merchants/MerchantMediaDetailModal';

export type MerchantDetailTab = 'overview' | 'products' | 'posts' | 'reviews' | 'reports';

export interface MerchantDetailModalProps {
  businessId: string | null;
  initialTab?: MerchantDetailTab;
  postId?: string | null;
  productId?: string | null;
  reviewId?: string | null;
  commentId?: string | null;
  readOnly?: boolean;
  onClose: () => void;
  onStatusUpdated?: () => void;
}

function formatDate(v?: string) {
  if (!v) return '-';
  const d = new Date(v);
  return isNaN(d.getTime())
    ? v
    : d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const MerchantDetailModal: React.FC<MerchantDetailModalProps> = ({
  businessId,
  initialTab = 'overview',
  postId = null,
  productId = null,
  reviewId = null,
  commentId = null,
  readOnly = false,
  onClose,
  onStatusUpdated,
}) => {
  const { isCLevel } = usePermission();
  const isCLevelUser = isCLevel();

  const [detail, setDetail] = useState<RegisteredMerchantDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<MerchantDetailTab>(initialTab);
  const [mediaModal, setMediaModal] = useState<MerchantMediaModalTarget | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reasonDetail, setReasonDetail] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    if (!businessId) {
      setDetail(null);
      setMediaModal(null);
      setNotice(null);
      return;
    }

    let active = true;
    setLoading(true);
    setDetail(null);
    setMediaModal(null);
    setNotice(null);
    setReasonDetail('');
    setReasonError(null);

    merchantsApi
      .detail(businessId)
      .then((d) => {
        if (!active) return;
        setDetail(d);
        setDetailTab(initialTab);

        if (postId) {
          const foundPost = (d.posts || []).find((p) => p.post_id === postId);
          setDetailTab('posts');
          if (foundPost) {
            setMediaModal({ type: 'post', item: foundPost });
          } else {
            setNotice('The reported post was not found (it may have been deleted).');
          }
        } else if (productId) {
          const foundProduct = (d.products || []).find((p) => p.product_id === productId);
          setDetailTab('products');
          if (foundProduct) {
            setMediaModal({ type: 'product', item: foundProduct });
          } else {
            setNotice('The reported product was not found (it may have been deleted).');
          }
        } else if (reviewId) {
          setDetailTab('reviews');
          const foundReview = (d.reviews || []).find((r) => r.review_id === reviewId);
          if (foundReview) {
            setTimeout(() => {
              const el = document.getElementById(`merchant-review-${reviewId}`);
              el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 150);
          } else {
            setNotice('The reported review was not found (it may have been deleted).');
          }
        }
      })
      .catch((err: any) => {
        if (active) {
          alert(err?.message || 'Failed to load merchant details');
          onClose();
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [businessId, initialTab, postId, productId, reviewId]);

  useEffect(() => {
    if (!businessId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !previewImg && !mediaModal) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [businessId, previewImg, mediaModal, onClose]);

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
      setDetail((prev) =>
        prev ? { ...prev, status: nextStatus, is_active: nextStatus === 'active' } : prev
      );
      setReasonDetail('');
      onStatusUpdated?.();
    } catch (err: any) {
      alert(err?.message || 'Failed to update merchant status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (!businessId) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
        onClick={() => !loading && onClose()}
      >
        <div
          className="bg-white rounded-2xl max-w-4xl w-full h-[82vh] max-h-[760px] flex flex-col shadow-2xl border border-gray-200 overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {loading ? (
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
                      @{detail.handle || detail.business_id} • {detail.store_type || 'Merchant'} • ★{' '}
                      {detail.average_rating.toFixed(1)} ({detail.review_count} reviews)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl text-sm font-bold cursor-pointer shrink-0"
                >
                  ✕
                </button>
              </div>

              {/* Tab Bar */}
              <div className="px-5 pt-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center gap-1 overflow-x-auto shrink-0">
                {[
                  { key: 'overview' as const, label: 'Overview', count: null },
                  {
                    key: 'products' as const,
                    label: 'Products',
                    count: detail.products?.length ?? detail.product_count ?? 0,
                  },
                  {
                    key: 'posts' as const,
                    label: 'Posts',
                    count: detail.posts?.length ?? detail.post_count ?? 0,
                  },
                  {
                    key: 'reviews' as const,
                    label: 'Reviews',
                    count: detail.reviews?.length ?? detail.review_count ?? 0,
                  },
                  {
                    key: 'reports' as const,
                    label: 'Reports',
                    count: detail.reports?.length ?? detail.report_count ?? 0,
                  },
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
                        <span className="font-semibold text-gray-900 block">
                          {detail.phone_contact || '-'}
                        </span>
                        <span className="text-[11px] text-gray-500 block">
                          WA: {detail.whatsapp_contact || '-'}
                        </span>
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
                          {detail.products?.length ?? detail.product_count} Products •{' '}
                          {detail.posts?.length ?? 0} Posts
                        </span>
                        <span className="text-[11px] text-gray-500 block">
                          {detail.reviews?.length ?? detail.review_count} Reviews •{' '}
                          {detail.reports?.length ?? detail.report_count} Reports
                        </span>
                      </div>
                      <div className="bg-white border border-gray-200/80 rounded-xl p-3">
                        <span className="text-gray-400 block mb-0.5">Social Media</span>
                        <span className="text-[11px] text-gray-700 block truncate">
                          IG: {detail.social_instagram || '-'}
                        </span>
                        <span className="text-[11px] text-gray-700 block truncate">
                          TikTok: {detail.social_tiktok || '-'}
                        </span>
                      </div>
                      <div className="bg-white border border-gray-200/80 rounded-xl p-3">
                        <span className="text-gray-400 block mb-0.5">Registered</span>
                        <span className="font-semibold text-gray-900 block">
                          {formatDate(detail.created_at)}
                        </span>
                        <span className="text-[11px] text-gray-500 block font-mono">
                          {detail.business_id}
                        </span>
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
                        <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                          {detail.business_details}
                        </p>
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
                          {detail.status !== 'active' &&
                            (detail.status !== 'banned' || isCLevelUser) && (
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
                              This merchant is currently banned. Submit an unban request via the{' '}
                              <strong>Banned</strong> menu.
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {detailTab === 'products' && (
                  <div className="h-full space-y-3">
                    {notice && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 font-medium">
                        {notice}
                      </div>
                    )}
                    {mediaModal?.type === 'product' ? (
                      <MerchantMediaDetailModal
                        merchant={detail}
                        target={mediaModal}
                        highlightCommentId={commentId}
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
                                <p className="font-bold text-gray-900 line-clamp-1">
                                  {p.product_name}
                                </p>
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
                                <p className="text-[11px] text-gray-500 line-clamp-2">
                                  {p.product_description}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-gray-400 pt-0.5">
                                <span>
                                  Stock:{' '}
                                  {p.stock_quantity != null
                                    ? p.stock_quantity
                                    : p.stock_type || '-'}
                                </span>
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
                    {notice && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 font-medium">
                        {notice}
                      </div>
                    )}
                    {mediaModal?.type === 'post' ? (
                      <MerchantMediaDetailModal
                        merchant={detail}
                        target={mediaModal}
                        highlightCommentId={commentId}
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
                              <span className="font-mono text-[10px] text-gray-400">
                                {post.post_id}
                              </span>
                              {post.is_promotion && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  Promotion
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-gray-400">
                              {formatDate(post.created_at)}
                            </span>
                          </div>
                          {post.content && (
                            <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                              {post.content}
                            </p>
                          )}
                          {post.images && post.images.length > 0 && (
                            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                              {post.images.map((url, idx) => (
                                <div
                                  key={idx}
                                  className="aspect-square rounded-lg overflow-hidden border border-gray-200"
                                >
                                  <img
                                    src={url}
                                    alt={`Post ${idx + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              ))}
                            </div>
                          )}
                          {post.video_url && (
                            <div className="space-y-1.5">
                              <div className="relative w-full max-w-xs aspect-video rounded-lg overflow-hidden border border-gray-200 bg-black">
                                <video
                                  src={`${post.video_url}#t=0.5`}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-semibold">
                                  Video
                                </span>
                              </div>
                            </div>
                          )}
                          <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1 border-t border-gray-100">
                            <div className="flex items-center gap-4">
                              <span>♥ {post.like_count} Likes</span>
                              <span>💬 {post.comment_count} Comments</span>
                            </div>
                            <span className="text-teal-700 font-semibold">View Details &rarr;</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {detailTab === 'reviews' && (
                  <div className="h-full space-y-3">
                    {notice && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 font-medium">
                        {notice}
                      </div>
                    )}
                    {!detail.reviews || detail.reviews.length === 0 ? (
                      <div className="h-full min-h-[260px] bg-white border border-dashed border-gray-200 rounded-xl p-10 flex items-center justify-center text-xs text-gray-400">
                        No reviews yet for this merchant or its products.
                      </div>
                    ) : (
                      detail.reviews.map((rv) => {
                        const isHighlighted = Boolean(reviewId && rv.review_id === reviewId);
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
                                <span className="font-bold text-gray-900 truncate">
                                  {rv.reviewer_name}
                                </span>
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
                              <span className="text-[11px] text-gray-400 shrink-0">
                                {formatDate(rv.created_at)}
                              </span>
                            </div>
                            <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                              {rv.comment || '-'}
                            </p>
                            {rv.images && rv.images.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {rv.images.map((url, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setPreviewImg(url)}
                                    className="w-16 h-16 rounded-lg overflow-hidden border border-gray-200 hover:border-teal-400 cursor-pointer"
                                  >
                                    <img
                                      src={url}
                                      alt={`Review ${idx + 1}`}
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                ))}
                              </div>
                            )}
                            {rv.reply_comment && (
                              <div className="bg-teal-50/70 border border-teal-200/70 rounded-lg p-2.5 text-[11px] text-gray-700">
                                <span className="font-semibold text-teal-800 block mb-0.5">
                                  Merchant Reply:
                                </span>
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
                            <span className="text-[11px] text-gray-400">
                              {formatDate(rp.created_at)}
                            </span>
                          </div>
                          <p className="font-semibold text-gray-900">Reason: {rp.reason}</p>
                          {rp.description && (
                            <p className="text-gray-700 whitespace-pre-wrap">{rp.description}</p>
                          )}
                          <p className="text-[11px] text-gray-500">Reporter: {rp.reporter_name}</p>
                          {rp.admin_note && (
                            <div className="bg-teal-50/70 border border-teal-200/70 rounded-lg p-2.5 text-[11px] text-gray-700 whitespace-pre-wrap">
                              <span className="font-semibold text-teal-800 block mb-0.5">
                                Handling Note:
                              </span>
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

      {/* Image Preview Modal */}
      {previewImg && (
        <div
          className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4"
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
    </>
  );
};
