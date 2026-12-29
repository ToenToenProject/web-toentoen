"use client";

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  MessageCircle,
  Package,
  ShoppingBag,
  Star,
} from 'lucide-react';
import type {
  MerchantPostItem,
  MerchantProductItem,
  RegisteredMerchantDetail,
} from '@/constants/api/admin/merchants';

export type MerchantMediaModalTarget =
  | { type: 'product'; item: MerchantProductItem }
  | { type: 'post'; item: MerchantPostItem };

interface MerchantMediaDetailModalProps {
  merchant: RegisteredMerchantDetail;
  target: MerchantMediaModalTarget | null;
  highlightCommentId?: string | null;
  onClose: () => void;
}

const STARTER_AVATAR = '/assets/avatars/starter-photo-profile.jpg';

function formatDateTime(v?: string | null) {
  if (!v) return '-';
  const d = new Date(v);
  if (isNaN(d.getTime())) return v;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MerchantMediaDetailModal({
  merchant,
  target,
  highlightCommentId,
  onClose,
}: MerchantMediaDetailModalProps) {
  const [slideIndex, setSlideIndex] = useState(0);

  const mediaSlides = useMemo(() => {
    if (!target) return [];
    const slides: Array<{ kind: 'image' | 'video'; url: string }> = [];
    for (const img of target.item.images || []) {
      if (img) slides.push({ kind: 'image', url: img });
    }
    if (target.type === 'post' && target.item.video_url) {
      slides.push({ kind: 'video', url: target.item.video_url });
    }
    return slides;
  }, [target]);

  useEffect(() => {
    setSlideIndex(0);
    if (target && highlightCommentId) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`merchant-comment-${highlightCommentId}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [target, highlightCommentId]);

  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (mediaSlides.length > 1) {
        if (e.key === 'ArrowLeft') {
          setSlideIndex((prev) => (prev - 1 + mediaSlides.length) % mediaSlides.length);
        } else if (e.key === 'ArrowRight') {
          setSlideIndex((prev) => (prev + 1) % mediaSlides.length);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [target, mediaSlides.length, onClose]);

  if (!target) return null;

  const currentSlide = mediaSlides[slideIndex] || null;
  const isProduct = target.type === 'product';
  const product = isProduct ? target.item : null;
  const post = !isProduct ? target.item : null;

  const productReviews = isProduct
    ? (merchant.reviews || []).filter(
        (r) => r.review_type === 'product' && r.product_id === product!.product_id
      )
    : [];

  const comments = target.item.comments || [];

  return (
    <div className="h-full min-h-[420px] flex flex-col gap-2.5">
      <div className="flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 transition-colors cursor-pointer shadow-2xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isProduct ? 'Kembali ke Daftar Produk' : 'Kembali ke Daftar Postingan'}</span>
        </button>
        <span className="text-[11px] font-mono text-gray-400">
          {isProduct ? product!.product_id : post!.post_id}
        </span>
      </div>

      <div className="flex-1 min-h-0 bg-white border border-gray-200 rounded-xl shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* LEFT: IG-STYLE MEDIA STAGE */}
        <div className="md:col-span-7 bg-neutral-950 relative flex items-center justify-center min-h-[260px] md:min-h-0 overflow-hidden select-none">
          {currentSlide ? (
            currentSlide.kind === 'video' ? (
              <video
                key={currentSlide.url}
                src={currentSlide.url}
                controls
                playsInline
                className="w-full h-full max-h-[45vh] md:max-h-full object-contain bg-black"
              />
            ) : (
              <img
                src={currentSlide.url}
                alt={isProduct ? product!.product_name : `Post ${post!.post_id}`}
                className="w-full h-full max-h-[45vh] md:max-h-full object-contain"
              />
            )
          ) : (
            <div className="flex flex-col items-center justify-center text-neutral-500 gap-2 p-8">
              <Package className="w-10 h-10 opacity-50" />
              <span className="text-xs">Tidak ada media</span>
            </div>
          )}

          {mediaSlides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSlideIndex((prev) => (prev - 1 + mediaSlides.length) % mediaSlides.length)
                }
                aria-label="Media sebelumnya"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev + 1) % mediaSlides.length)}
                aria-label="Media berikutnya"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45">
                {mediaSlides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSlideIndex(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === slideIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* RIGHT: IG-STYLE DETAIL & COMMENTS PANEL */}
        <div className="md:col-span-5 flex flex-col min-h-0 bg-white border-t md:border-t-0 md:border-l border-gray-200">
          {/* Header */}
          <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={merchant.logo_url || STARTER_AVATAR}
                alt={merchant.business_name}
                onError={(e) => {
                  e.currentTarget.src = STARTER_AVATAR;
                }}
                className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-gray-900 truncate">
                    {merchant.business_name}
                  </span>
                  {post?.is_promotion && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 shrink-0">
                      Promosi
                    </span>
                  )}
                  {product && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        product.is_deleted
                          ? 'bg-rose-100 text-rose-700'
                          : product.is_active
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {product.is_deleted ? 'Dihapus' : product.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 truncate">
                  {merchant.handle ? `@${merchant.handle}` : isProduct ? product!.product_id : post!.post_id}
                </p>
              </div>
            </div>
          </div>

          {/* Scrollable Body: Caption/Product Info + Comments */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
            {isProduct && product ? (
              <>
                <div className="space-y-2 pb-3 border-b border-gray-100">
                  <h4 className="text-base font-bold text-gray-900 leading-snug">
                    {product.product_name}
                  </h4>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-lg font-extrabold text-teal-700">
                      Rp {product.price.toLocaleString('id-ID')}
                    </span>
                    {product.discount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-700">
                        Diskon {product.discount}%
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="bg-gray-50 border border-gray-200/70 rounded-lg px-2.5 py-1.5 text-[11px]">
                      <span className="text-gray-400 block">Stok</span>
                      <span className="font-semibold text-gray-800">
                        {product.stock_quantity != null
                          ? product.stock_quantity
                          : product.stock_type || '-'}
                      </span>
                    </div>
                    <div className="bg-gray-50 border border-gray-200/70 rounded-lg px-2.5 py-1.5 text-[11px]">
                      <span className="text-gray-400 block">Rating</span>
                      <span className="font-semibold text-gray-800 inline-flex items-center gap-1">
                        <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                        {product.average_rating.toFixed(1)} ({product.review_count})
                      </span>
                    </div>
                  </div>

                  {product.product_description && (
                    <div className="pt-1">
                      <span className="text-[11px] font-semibold text-gray-500 block mb-0.5">
                        Deskripsi Produk
                      </span>
                      <p className="text-xs text-gray-700 whitespace-pre-wrap leading-relaxed">
                        {product.product_description}
                      </p>
                    </div>
                  )}
                </div>

                {/* Product Comments & Reviews */}
                <div className="space-y-3">
                  <h5 className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Komentar &amp; Ulasan ({comments.length + productReviews.length})
                  </h5>

                  {comments.length === 0 && productReviews.length === 0 ? (
                    <p className="text-xs text-gray-400 py-4 text-center">
                      Belum ada komentar atau ulasan pada produk ini.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {productReviews.map((rv) => (
                        <div key={rv.review_id} className="flex gap-2.5 text-xs">
                          <img
                            src={rv.reviewer_avatar || STARTER_AVATAR}
                            alt={rv.reviewer_name}
                            onError={(e) => {
                              e.currentTarget.src = STARTER_AVATAR;
                            }}
                            className="w-7 h-7 rounded-full object-cover border border-gray-200 shrink-0 mt-0.5"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-gray-900">{rv.reviewer_name}</span>
                              <span className="text-amber-500 font-bold text-[11px]">
                                ★ {rv.rating}
                              </span>
                              <span className="px-1.5 py-0.2 rounded bg-teal-50 text-teal-700 text-[10px] font-semibold">
                                Ulasan
                              </span>
                            </div>
                            <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                              {rv.comment}
                            </p>
                            <span className="text-[10px] text-gray-400 block">
                              {formatDateTime(rv.created_at)}
                            </span>
                          </div>
                        </div>
                      ))}

                      {comments.map((cm) => {
                        const isHighlighted = Boolean(highlightCommentId && cm.comment_id === highlightCommentId);
                        return (
                        <div
                          key={cm.comment_id}
                          id={`merchant-comment-${cm.comment_id}`}
                          className={`flex gap-2.5 text-xs ${
                            isHighlighted ? 'bg-amber-50/90 border border-amber-300 rounded-xl p-2.5 -mx-1' : ''
                          }`}
                        >
                          <img
                            src={cm.author_avatar || STARTER_AVATAR}
                            alt={cm.author_name}
                            onError={(e) => {
                              e.currentTarget.src = STARTER_AVATAR;
                            }}
                            className="w-7 h-7 rounded-full object-cover border border-gray-200 shrink-0 mt-0.5"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-gray-900">{cm.author_name}</span>
                              {cm.author_username && (
                                <span className="text-[11px] text-gray-400">
                                  @{cm.author_username}
                                </span>
                              )}
                              {isHighlighted && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                                  Reported
                                </span>
                              )}
                            </div>
                            {cm.replied_to_account_name && (
                              <span className="text-[10px] text-teal-700 font-medium block">
                                Membalas @{cm.replied_to_account_name}
                              </span>
                            )}
                            <p className="text-gray-700 whitespace-pre-wrap leading-relaxed">
                              {cm.content}
                            </p>
                            <div className="flex items-center gap-3 text-[10px] text-gray-400">
                              <span>{formatDateTime(cm.created_at)}</span>
                              {cm.like_count > 0 && <span>{cm.like_count} suka</span>}
                            </div>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : post ? (
              <>
                {/* IG-style Caption */}
                <div className="flex gap-2.5 pb-3 border-b border-gray-100 text-xs">
                  <img
                    src={merchant.logo_url || STARTER_AVATAR}
                    alt={merchant.business_name}
                    onError={(e) => {
                      e.currentTarget.src = STARTER_AVATAR;
                    }}
                    className="w-7 h-7 rounded-full object-cover border border-gray-200 shrink-0 mt-0.5"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                      <span className="font-bold text-gray-900 mr-1.5">
                        {merchant.business_name}
                      </span>
                      {post.content || '(Tanpa caption)'}
                    </p>
                    <span className="text-[10px] text-gray-400 block">
                      {formatDateTime(post.created_at)}
                    </span>
                  </div>
                </div>

                {/* IG-style Comments List */}
                <div className="space-y-3">
                  <h5 className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Komentar ({comments.length})
                  </h5>

                  {comments.length === 0 ? (
                    <p className="text-xs text-gray-400 py-6 text-center">
                      Belum ada komentar pada postingan ini.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {comments.map((cm) => {
                        const isHighlighted = Boolean(highlightCommentId && cm.comment_id === highlightCommentId);
                        return (
                        <div
                          key={cm.comment_id}
                          id={`merchant-comment-${cm.comment_id}`}
                          className={`flex gap-2.5 text-xs ${
                            isHighlighted ? 'bg-amber-50/90 border border-amber-300 rounded-xl p-2.5 -mx-1' : ''
                          }`}
                        >
                          <img
                            src={cm.author_avatar || STARTER_AVATAR}
                            alt={cm.author_name}
                            onError={(e) => {
                              e.currentTarget.src = STARTER_AVATAR;
                            }}
                            className="w-7 h-7 rounded-full object-cover border border-gray-200 shrink-0 mt-0.5"
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                              <span className="font-bold text-gray-900 mr-1.5">
                                {cm.author_name}
                              </span>
                              {isHighlighted && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold mr-1.5">
                                  Reported
                                </span>
                              )}
                              {cm.replied_to_account_name && (
                                <span className="text-teal-700 font-medium mr-1">
                                  @{cm.replied_to_account_name}
                                </span>
                              )}
                              {cm.content}
                            </p>
                            <div className="flex items-center gap-3 text-[10px] text-gray-400">
                              <span>{formatDateTime(cm.created_at)}</span>
                              {cm.like_count > 0 && <span>{cm.like_count} suka</span>}
                            </div>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>

          {/* IG-style Footer Stats */}
          <div className="px-4 py-3 border-t border-gray-200 bg-gray-50/60 shrink-0 space-y-1">
            <div className="flex items-center gap-4 text-xs font-semibold text-gray-700">
              <span className="inline-flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-rose-500" />
                {target.item.like_count.toLocaleString('id-ID')} Suka
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-gray-500" />
                {(isProduct ? comments.length : post!.comment_count).toLocaleString('id-ID')} Komentar
              </span>
              {isProduct && product && (
                <>
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-gray-500" />
                    {product.view_count.toLocaleString('id-ID')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-teal-600" />
                    {product.sold_count.toLocaleString('id-ID')} Terjual
                  </span>
                </>
              )}
            </div>
            <p className="text-[10px] text-gray-400">
              Dipublikasikan {formatDateTime(target.item.created_at)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
