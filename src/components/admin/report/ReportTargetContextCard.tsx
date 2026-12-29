"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { adminApi, type ReportTargetContext } from "@/constants/api/admin/report";
import {
  MerchantDetailModal,
  type MerchantDetailTab,
} from "@/components/admin/merchants/MerchantDetailModal";

interface ReportTargetContextCardProps {
  reportId: string;
  userDetailBaseHref?: string;
  onContextLoaded?: (ctx: ReportTargetContext | null) => void;
  onPreviewImage?: (url: string) => void;
  onOpenMerchantModal?: (target: ReferenceTarget) => void;
}

function isVideoMediaUrl(url: string): boolean {
  return /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(url) || /\/videos?\//i.test(url);
}

export interface ReferenceTarget {
  label: string;
  businessId: string;
  tab: MerchantDetailTab;
  postId?: string | null;
  productId?: string | null;
  reviewId?: string | null;
  commentId?: string | null;
}

function resolveReferenceDestination(ctx: ReportTargetContext): ReferenceTarget | null {
  const t = String(ctx.targetType || "").toLowerCase();
  const upperId = String(ctx.targetId || "").toUpperCase();
  const parentType = String(ctx.parentContext?.type || "").toLowerCase();
  const parentId = ctx.parentContext?.id;
  const businessId =
    ctx.businessId ||
    (t === "business" || upperId.startsWith("BUS") ? ctx.targetId : null) ||
    (parentType === "business" ? parentId : null);

  if (!businessId) return null;

  if (t === "post" || upperId.startsWith("PST")) {
    return { label: "View Reported Post", businessId, tab: "posts", postId: ctx.targetId };
  }

  if (t === "product" || upperId.startsWith("PRD")) {
    return { label: "View Reported Product", businessId, tab: "products", productId: ctx.targetId };
  }

  if (t === "comment" || upperId.startsWith("BPC") || upperId.startsWith("PCM")) {
    if (parentType === "post" && parentId) {
      return {
        label: "View Comment on Post",
        businessId,
        tab: "posts",
        postId: parentId,
        commentId: ctx.targetId,
      };
    }
    if (parentType === "product" && parentId) {
      return {
        label: "View Comment on Product",
        businessId,
        tab: "products",
        productId: parentId,
        commentId: ctx.targetId,
      };
    }
  }

  if (
    t === "review" ||
    upperId.startsWith("PRV") ||
    upperId.startsWith("REV") ||
    upperId.startsWith("RVW") ||
    upperId.startsWith("PRC") ||
    upperId.startsWith("RVC") ||
    parentType === "product_review" ||
    parentType === "business_review"
  ) {
    const reviewId =
      parentType === "product_review" || parentType === "business_review"
        ? parentId || ctx.targetId
        : ctx.targetId;
    return {
      label: upperId.startsWith("PRC") || upperId.startsWith("RVC") ? "View Reply on Review" : "View Reported Review",
      businessId,
      tab: "reviews",
      reviewId,
      commentId: upperId.startsWith("PRC") || upperId.startsWith("RVC") ? ctx.targetId : null,
    };
  }

  if (t === "business" || upperId.startsWith("BUS")) {
    return { label: "View Reported Store", businessId, tab: "overview" };
  }

  return { label: "View Store Details", businessId, tab: "overview" };
}

export const ReportTargetContextCard: React.FC<ReportTargetContextCardProps> = ({
  reportId,
  userDetailBaseHref = "/admin/supervisor/users",
  onContextLoaded,
  onPreviewImage,
  onOpenMerchantModal,
}) => {
  const [ctx, setCtx] = useState<ReportTargetContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [refModalOpen, setRefModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const cleanId = String(reportId || "").replace(/^#/, "");
    if (!cleanId || cleanId.startsWith("TCK-")) {
      setCtx(null);
      setLoading(false);
      onContextLoaded?.(null);
      return;
    }

    setLoading(true);
    adminApi
      .getReportContext(cleanId)
      .then((res) => {
        if (!active) return;
        const data = (res?.data || null) as ReportTargetContext | null;
        setCtx(data);
        onContextLoaded?.(data);
      })
      .catch(() => {
        if (!active) return;
        setCtx(null);
        onContextLoaded?.(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reportId]);

  if (loading) {
    return (
      <div className="bg-white border border-gray-200/80 rounded-xl p-4 space-y-2 animate-pulse">
        <div className="h-3 w-40 bg-gray-200 rounded" />
        <div className="h-14 w-full bg-gray-100 rounded-lg" />
      </div>
    );
  }

  if (!ctx) return null;

  const isStaffView = userDetailBaseHref.includes("/admin/staff");
  const refDestination = resolveReferenceDestination(ctx);

  const stateBadge =
    ctx.contentState === "DELETED"
      ? { label: ctx.hasSnapshot ? "Deleted (Archived)" : "Content Deleted", cls: "bg-rose-50 text-rose-700 border-rose-200" }
      : ctx.contentState === "EDITED"
        ? { label: "Edited after report", cls: "bg-amber-50 text-amber-700 border-amber-200" }
        : { label: "Live", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };

  return (
    <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
      {/* Header + Content */}
      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-gray-900">Report Context</span>
            <span className="text-gray-300">&bull;</span>
            <span className="text-gray-500">{ctx.sourceLabel}</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${stateBadge.cls}`}>
              {stateBadge.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {refDestination && (
              <button
                type="button"
                onClick={() => {
                  if (onOpenMerchantModal) {
                    onOpenMerchantModal(refDestination);
                  } else {
                    setRefModalOpen(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-[#007A74] text-[11px] font-semibold transition-colors cursor-pointer"
                title="Inspect the reported item in Merchant Detail Modal"
              >
                <span>{refDestination.label}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
            {ctx.relatedReportsCount > 0 && (
              <span className="text-[11px] font-medium text-rose-600">
                +{ctx.relatedReportsCount} similar reports
              </span>
            )}
          </div>
        </div>

        {/* Parent Context (inline metadata row instead of nested box) */}
        {ctx.parentContext && (
          <div className="flex items-baseline justify-between gap-3 text-xs pt-0.5">
            <div className="min-w-0">
              <span className="text-gray-400 mr-1.5">
                {ctx.parentContext.label === "Bisnis Pembuat" || ctx.parentContext.label === "Dari Toko" || ctx.parentContext.label === "Toko Pemilik"
                  ? "From Store"
                  : ctx.parentContext.label}:
              </span>
              <span className="font-semibold text-gray-800">{ctx.parentContext.title}</span>
              {ctx.parentContext.preview && (
                <span className="text-gray-500 ml-1.5 truncate">&ldquo;{ctx.parentContext.preview}&rdquo;</span>
              )}
            </div>
            <span className="font-mono text-[10px] text-gray-400 shrink-0">{ctx.parentContext.id}</span>
          </div>
        )}

        {/* Target Content Preview */}
        <div className="space-y-2 text-xs">
          {(() => {
            const isPostTarget =
              String(ctx.targetType || "").toLowerCase() === "post" ||
              String(ctx.targetId || "").toUpperCase().startsWith("PST");
            return (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-gray-900">
                    {isPostTarget ? "Post Caption" : ctx.title || ctx.targetId}
                  </span>
                  <span className="font-mono text-[10px] text-gray-400">{ctx.targetId}</span>
                </div>

                {(typeof ctx.rating === "number" || typeof ctx.price === "number") && (
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                    {typeof ctx.rating === "number" && (
                      <span className="text-amber-700">★ {ctx.rating} / 5</span>
                    )}
                    {typeof ctx.price === "number" && (
                      <span className="text-emerald-700">Rp {ctx.price.toLocaleString("id-ID")}</span>
                    )}
                  </div>
                )}

                {ctx.content ? (
                  <p className="text-gray-800 leading-relaxed whitespace-pre-wrap bg-gray-50/80 rounded-lg px-3 py-2.5">
                    {ctx.content}
                  </p>
                ) : (
                  <p className="text-gray-400 italic text-[11px]">
                    {isPostTarget ? "No caption." : "No content text."}
                  </p>
                )}
              </>
            );
          })()}

          {ctx.contentState === "EDITED" && ctx.snapshotContent && (
            <div className="rounded-lg bg-amber-50/60 border border-amber-200/70 p-2.5 space-y-1">
              <span className="text-[10px] font-semibold uppercase text-amber-800 block">
                Original Content When Reported
              </span>
              <p className="text-[11px] text-amber-900 whitespace-pre-wrap">{ctx.snapshotContent}</p>
            </div>
          )}

          {ctx.mediaUrls.length > 0 && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              {ctx.mediaUrls.slice(0, 6).map((url, idx) => {
                const isVideo = isVideoMediaUrl(url);
                return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onPreviewImage?.(url)}
                  className="relative block rounded-lg overflow-hidden border border-gray-200 bg-gray-50 hover:border-teal-400 transition-colors cursor-pointer"
                  title={isVideo ? "Click to play video" : "Click to enlarge media"}
                >
                  {isVideo ? (
                    <>
                      <video
                        src={`${url}#t=0.5`}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-16 object-cover bg-black"
                      />
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[9px] font-semibold">
                        Video
                      </span>
                    </>
                  ) : (
                    <img src={url} alt={`Content ${idx + 1}`} className="w-full h-16 object-cover" />
                  )}
                </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Offender & Reporter Summary (flat 2-column strip) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-100 text-xs">
        {ctx.reportedAccount && (
          <div className="p-3.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                Reported Account
              </span>
              <span
                className={`text-[10px] font-semibold ${
                  ctx.reportedAccount.status === "banned"
                    ? "text-red-600"
                    : ctx.reportedAccount.status === "suspended"
                      ? "text-amber-700"
                      : "text-emerald-700"
                }`}
              >
                {ctx.reportedAccount.status === "banned"
                  ? "Banned"
                  : ctx.reportedAccount.status === "suspended"
                    ? "Suspended"
                    : "Active"}
              </span>
            </div>
            <p className="font-semibold text-gray-900 truncate">{ctx.reportedAccount.name}</p>
            <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500">
              <span>
                {ctx.reportedAccount.role === "owner"
                  ? "Store Owner"
                  : ctx.reportedAccount.role === "business_admin"
                    ? "Store Admin"
                    : ctx.reportedAccount.role === "customer"
                      ? "User"
                      : ctx.reportedAccount.role}{" "}
                &bull; Violation Points {ctx.reportedAccount.suspendPoints}/3
              </span>
              <Link
                href={`${userDetailBaseHref}/${encodeURIComponent(ctx.reportedAccount.accountId)}`}
                className="text-teal-700 hover:underline font-medium shrink-0"
              >
                Manage Account &rarr;
              </Link>
            </div>
          </div>
        )}

        <div className="p-3.5 space-y-1">
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider block">
            Reporter Activity
          </span>
          <p className="text-gray-700 font-medium">
            {ctx.reporterStats.totalReports} {ctx.reporterStats.totalReports === 1 ? 'report' : 'reports'} submitted
          </p>
          <p className="text-[11px] text-gray-500">
            Rejected reports:{" "}
            <span className={ctx.reporterStats.rejectedReports > 0 ? "text-rose-600 font-semibold" : "text-gray-700 font-medium"}>
              {ctx.reporterStats.rejectedReports}
            </span>
          </p>
        </div>
      </div>

      {refDestination && (
        <MerchantDetailModal
          businessId={refModalOpen ? refDestination.businessId : null}
          initialTab={refDestination.tab}
          postId={refDestination.postId}
          productId={refDestination.productId}
          reviewId={refDestination.reviewId}
          commentId={refDestination.commentId}
          readOnly={isStaffView}
          onClose={() => setRefModalOpen(false)}
        />
      )}
    </div>
  );
};
