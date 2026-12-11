"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { adminApi, type ReportTargetContext } from "@/constants/api/admin/report";

interface ReportTargetContextCardProps {
  reportId: string;
  userDetailBaseHref?: string;
  onContextLoaded?: (ctx: ReportTargetContext | null) => void;
  onPreviewImage?: (url: string) => void;
}

export const ReportTargetContextCard: React.FC<ReportTargetContextCardProps> = ({
  reportId,
  userDetailBaseHref = "/admin/supervisor/users",
  onContextLoaded,
  onPreviewImage,
}) => {
  const [ctx, setCtx] = useState<ReportTargetContext | null>(null);
  const [loading, setLoading] = useState(true);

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

  const stateBadge =
    ctx.contentState === "DELETED"
      ? { label: ctx.hasSnapshot ? "Dihapus (Snapshot)" : "Konten Dihapus", cls: "bg-rose-50 text-rose-700 border-rose-200" }
      : ctx.contentState === "EDITED"
        ? { label: "Diedit setelah dilaporkan", cls: "bg-amber-50 text-amber-700 border-amber-200" }
        : { label: "Live", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };

  return (
    <div className="bg-white border border-teal-200/80 rounded-xl p-4 space-y-3 shadow-2xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-100">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
            Asal &amp; Konteks Objek
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
            {ctx.sourceLabel}
          </span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${stateBadge.cls}`}>
            {stateBadge.label}
          </span>
        </div>

        {ctx.relatedReportsCount > 0 && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            +{ctx.relatedReportsCount} laporan lain pada target ini
          </span>
        )}
      </div>

      {/* Parent Breadcrumb Context (for comments / replies / reviews / products) */}
      {ctx.parentContext && (
        <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {ctx.parentContext.label}
            </span>
            <span className="font-mono text-[10px] text-slate-400 truncate">
              {ctx.parentContext.id}
            </span>
          </div>
          <p className="font-semibold text-slate-800">{ctx.parentContext.title}</p>
          {ctx.parentContext.preview && (
            <p className="text-[11px] text-slate-600 line-clamp-2 whitespace-pre-wrap">
              &ldquo;{ctx.parentContext.preview}&rdquo;
            </p>
          )}
        </div>
      )}

      {/* Target Content Preview */}
      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold text-gray-900">{ctx.title || ctx.targetId}</span>
          <span className="font-mono text-[10px] text-gray-400">{ctx.targetId}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {typeof ctx.rating === "number" && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-bold text-[11px]">
              ★ {ctx.rating} / 5
            </span>
          )}
          {typeof ctx.price === "number" && (
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[11px]">
              Rp {ctx.price.toLocaleString("id-ID")}
            </span>
          )}
        </div>

        {ctx.content ? (
          <p className="text-gray-800 leading-relaxed whitespace-pre-wrap bg-gray-50 border border-gray-200/70 rounded-lg p-2.5">
            {ctx.content}
          </p>
        ) : (
          <p className="text-gray-400 italic text-[11px]">
            Tidak ada teks konten (atau konten sudah dihapus sebelum snapshot tersedia).
          </p>
        )}

        {ctx.contentState === "EDITED" && ctx.snapshotContent && (
          <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-2.5 space-y-1">
            <span className="text-[10px] font-bold uppercase text-amber-800 block">
              Snapshot Asli Saat Dilaporkan:
            </span>
            <p className="text-[11px] text-amber-900 whitespace-pre-wrap">{ctx.snapshotContent}</p>
          </div>
        )}

        {ctx.mediaUrls.length > 0 && (
          <div className="grid grid-cols-3 gap-2 pt-1">
            {ctx.mediaUrls.slice(0, 6).map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onPreviewImage?.(url)}
                className="block rounded-lg overflow-hidden border border-gray-200 bg-gray-50 hover:border-teal-400 transition-colors cursor-pointer"
                title="Klik untuk memperbesar media konten"
              >
                <img src={url} alt={`Konten ${idx + 1}`} className="w-full h-16 object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Offender & Reporter Risk Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-gray-100 text-[11px]">
        {ctx.reportedAccount && (
          <div className="rounded-lg border border-gray-200 bg-gray-50/80 p-2.5 space-y-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-bold text-gray-500 uppercase text-[10px]">Akun Terlapor</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                  ctx.reportedAccount.status === "banned"
                    ? "bg-red-100 text-red-700"
                    : ctx.reportedAccount.status === "suspended"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {ctx.reportedAccount.status}
              </span>
            </div>
            <p className="font-bold text-gray-900 truncate">{ctx.reportedAccount.name}</p>
            <p className="text-gray-500">
              Role: <span className="font-semibold text-gray-700">{ctx.reportedAccount.role}</span> • Poin Suspend:{" "}
              <span className="font-bold text-amber-700">{ctx.reportedAccount.suspendPoints}/3</span>
            </p>
            <Link
              href={`${userDetailBaseHref}/${encodeURIComponent(ctx.reportedAccount.accountId)}`}
              className="inline-block text-teal-700 hover:underline font-semibold pt-0.5"
            >
              Lihat Profil &amp; Moderasi Akun ↗
            </Link>
          </div>
        )}

        <div className="rounded-lg border border-gray-200 bg-gray-50/80 p-2.5 space-y-1">
          <span className="font-bold text-gray-500 uppercase text-[10px] block">
            Riwayat Pelapor
          </span>
          <p className="text-gray-700">
            Total laporan dibuat:{" "}
            <strong className="text-gray-900">{ctx.reporterStats.totalReports}</strong>
          </p>
          <p className="text-gray-700">
            Laporan ditolak / tidak valid:{" "}
            <strong
              className={
                ctx.reporterStats.rejectedReports > 0 ? "text-rose-600" : "text-gray-900"
              }
            >
              {ctx.reporterStats.rejectedReports}
            </strong>
          </p>
        </div>
      </div>
    </div>
  );
};
