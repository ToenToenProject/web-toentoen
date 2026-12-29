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

  const SOURCE_LABEL_MAP: Record<string, string> = {
    "Profil Bisnis": "Store Profile",
    "Postingan Feed": "Feed Post",
    "Produk / Katalog": "Product / Catalog",
    "Ulasan Produk": "Product Review",
    "Ulasan Toko": "Store Review",
    "Komentar Produk": "Product Comment",
    "Balasan Ulasan Produk": "Product Review Reply",
    "Balasan Ulasan Toko": "Store Review Reply",
    "Komentar Postingan": "Post Comment",
    "Objek": "Target",
  };
  const displaySourceLabel = SOURCE_LABEL_MAP[ctx.sourceLabel] || ctx.sourceLabel;

  const isPostTarget =
    String(ctx.targetType || "").toLowerCase() === "post" ||
    String(ctx.targetId || "").toUpperCase().startsWith("PST");

  const accountStatusStyle =
    ctx.reportedAccount?.status === "banned"
      ? { label: "Banned", cls: "bg-rose-50 text-rose-700 border-rose-200" }
      : ctx.reportedAccount?.status === "suspended"
        ? { label: "Suspended", cls: "bg-amber-50 text-amber-700 border-amber-200" }
        : { label: "Active", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };

  return (
    <div className="bg-white border border-gray-200/90 rounded-xl shadow-2xs overflow-hidden divide-y divide-gray-100">
      {/* Tinted Card Header */}
      <div className="px-4 py-2.5 bg-gray-50/75 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Report Context
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-[11px] font-medium text-gray-600">
            {displaySourceLabel}
          </span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${stateBadge.cls}`}>
            {stateBadge.label}
          </span>
          {ctx.relatedReportsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[10px] font-semibold text-rose-600">
              +{ctx.relatedReportsCount} similar
            </span>
          )}
        </div>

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
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-teal-50 border border-teal-200/90 text-[#007A74] text-[11px] font-semibold transition-colors shadow-2xs cursor-pointer"
            title="Inspect the reported item in Merchant Detail Modal"
          >
            <span>{refDestination.label}</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Main Target Content Body */}
      <div className="p-4 space-y-3">
        {/* Parent Context Strip */}
        {ctx.parentContext && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-gray-50/80 border border-gray-100 px-3 py-1.5 text-xs">
            <div className="min-w-0 truncate">
              <span className="text-gray-400 mr-1.5">
                {ctx.parentContext.label === "Bisnis Pembuat" || ctx.parentContext.label === "Dari Toko" || ctx.parentContext.label === "Toko Pemilik"
                  ? "From Store"
                  : ctx.parentContext.label}:
              </span>
              <span className="font-semibold text-gray-800">{ctx.parentContext.title}</span>
              {ctx.parentContext.preview && (
                <span className="text-gray-500 ml-1.5">&ldquo;{ctx.parentContext.preview}&rdquo;</span>
              )}
            </div>
            <span className="font-mono text-[10px] text-gray-400 shrink-0">{ctx.parentContext.id}</span>
          </div>
        )}

        {/* Target Title + ID */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-gray-900">
              {isPostTarget ? "Post Caption" : ctx.title || ctx.targetId}
            </span>
            <span className="font-mono text-[10px] text-gray-500 bg-gray-100/80 px-2 py-0.5 rounded-md">
              {ctx.targetId}
            </span>
          </div>

          {(typeof ctx.rating === "number" || typeof ctx.price === "number") && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              {typeof ctx.rating === "number" && (
                <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-amber-700">
                  ★ {ctx.rating} / 5
                </span>
              )}
              {typeof ctx.price === "number" && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-emerald-700">
                  Rp {ctx.price.toLocaleString("id-ID")}
                </span>
              )}
            </div>
          )}

          {ctx.content ? (
            <p className="text-[13px] text-gray-700 leading-relaxed whitespace-pre-wrap bg-gray-50/75 border border-gray-100 rounded-lg px-3.5 py-2.5">
              {ctx.content}
            </p>
          ) : (
            <p className="text-gray-400 italic text-xs">
              {isPostTarget ? "No caption." : "No content text."}
            </p>
          )}

          {ctx.contentState === "EDITED" && ctx.snapshotContent && (
            <div className="rounded-lg bg-amber-50/60 border border-amber-200/70 p-3 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">
                Original Content When Reported
              </span>
              <p className="text-xs text-amber-900 whitespace-pre-wrap leading-relaxed">{ctx.snapshotContent}</p>
            </div>
          )}

          {ctx.mediaUrls.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-0.5">
              {ctx.mediaUrls.slice(0, 6).map((url, idx) => {
                const isVideo = isVideoMediaUrl(url);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onPreviewImage?.(url)}
                    className="group relative block rounded-lg overflow-hidden border border-gray-200/90 bg-gray-50 hover:border-teal-400 hover:shadow-xs transition-all cursor-pointer"
                    title={isVideo ? "Click to play video" : "Click to enlarge media"}
                  >
                    {isVideo ? (
                      <>
                        <video
                          src={`${url}#t=0.5`}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-20 object-cover bg-black"
                        />
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-semibold">
                          Video
                        </span>
                      </>
                    ) : (
                      <img
                        src={url}
                        alt={`Content ${idx + 1}`}
                        className="w-full h-20 object-cover group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Offender & Reporter Summary Footer */}
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-100 bg-gray-50/40">
        {ctx.reportedAccount && (
          <div className="p-4 flex flex-col justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Reported Account
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${accountStatusStyle.cls}`}>
                  {accountStatusStyle.label}
                </span>
              </div>
              <p className="text-[13px] font-bold text-gray-900 truncate">{ctx.reportedAccount.name}</p>
              <p className="text-[11px] text-gray-500">
                {ctx.reportedAccount.role === "owner"
                  ? "Store Owner"
                  : ctx.reportedAccount.role === "business_admin"
                    ? "Store Admin"
                    : ctx.reportedAccount.role === "customer"
                      ? "User"
                      : ctx.reportedAccount.role}
                <span className="mx-1.5 text-gray-300">&bull;</span>
                <span>
                  Violation Points:{" "}
                  <strong className={ctx.reportedAccount.suspendPoints > 0 ? "text-rose-600" : "text-gray-700"}>
                    {ctx.reportedAccount.suspendPoints}/2
                  </strong>
                </span>
              </p>
            </div>
            <Link
              href={`${userDetailBaseHref}/${encodeURIComponent(ctx.reportedAccount.accountId)}`}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#007A74] hover:text-[#005e59] hover:underline w-fit"
            >
              <span>Manage Account</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        )}

        <div className="p-4 flex flex-col justify-between gap-2">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
              Reporter Activity
            </span>
            <p className="text-[13px] font-bold text-gray-900">
              {ctx.reporterStats.totalReports} {ctx.reporterStats.totalReports === 1 ? "report" : "reports"} submitted
            </p>
            <p className="text-[11px] text-gray-500">
              Rejected reports:{" "}
              <strong className={ctx.reporterStats.rejectedReports > 0 ? "text-rose-600" : "text-gray-700"}>
                {ctx.reporterStats.rejectedReports}
              </strong>
            </p>
          </div>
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
