"use client";

import React, { useEffect, useState } from "react";
import { BASE_URL } from "@/constants/api/admin/login";
import { Skeleton } from "@/components/ui/Skeleton";
import { ChevronDown, ChevronRight } from "lucide-react";

interface ScoreComponentItem {
  label: string;
  weight: number;
  rawValue: string;
  normalizedScore: number;
  trendPercent?: number;
}

interface MemberScoreRow {
  id: string;
  workerId?: string;
  name: string;
  role: string;
  avatar?: string;
  score: number;
  maxScore: number;
  components: ScoreComponentItem[];
}

interface ScoreCategory {
  score: number;
  maxScore: number;
  components: ScoreComponentItem[];
  supervisor?: {
    id: string;
    name: string;
    role: string;
    avatar?: string;
  };
  members?: MemberScoreRow[];
}

interface CooScoresResponse {
  period: string;
  customerSupport: ScoreCategory;
  salesPartnership: ScoreCategory;
  socialMediaMarketing: ScoreCategory;
}

const STARTER_AVATAR = "/assets/avatars/starter-photo-profile.jpg";

function safeAvatar(url?: string) {
  if (!url || url.includes("unsplash.com") || url.includes("pravatar.cc")) {
    return STARTER_AVATAR;
  }
  return url;
}

export const CooScorecardsSection: React.FC<{ selectedDate?: string; embedded?: boolean }> = ({
  selectedDate,
  embedded = false,
}) => {
  const [data, setData] = useState<CooScoresResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    support: true,
    sales: true,
    social: true,
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const qs = selectedDate ? `?date=${encodeURIComponent(selectedDate)}` : "";

    fetch(`${BASE_URL}/cmo/coo-scores${qs}`, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then((res) => res.json())
      .then((json) => {
        if (active && json?.success && json.data) {
          setData(json.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDate]);

  if (loading) {
    return (
      <div className="bg-white border border-gray-200/90 rounded-xl p-5 sm:p-6 shadow-2xs space-y-6 animate-pulse">
        <Skeleton className="h-4 w-56 rounded" />
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="border-b border-gray-100 last:border-b-0 pb-6 last:pb-0 space-y-3">
            <Skeleton className="h-3.5 w-44 rounded" />
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              <div className="md:col-span-3 flex items-center gap-3">
                <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3.5 w-28 rounded" />
                  <Skeleton className="h-2.5 w-20 rounded" />
                </div>
              </div>
              <div className="md:col-span-9 grid grid-cols-2 sm:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((__, cIdx) => (
                  <div key={cIdx} className="space-y-1.5">
                    <Skeleton className="h-2.5 w-24 rounded" />
                    <Skeleton className="h-3.5 w-14 rounded" />
                    <Skeleton className="h-2.5 w-16 rounded" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!data) return null;

  const rows = [
    {
      key: "support",
      divisionName: "Customer Support",
      overviewLabel: "Customer Support Score",
      payload: data.customerSupport,
      colsClass: "sm:grid-cols-4",
    },
    {
      key: "sales",
      divisionName: "Sales & Merchant Partnership",
      overviewLabel: "Sales & Merchant Partnership Score",
      payload: data.salesPartnership,
      colsClass: "sm:grid-cols-5",
    },
    {
      key: "social",
      divisionName: "Social Media Marketing",
      overviewLabel: "Social Media Marketing Score",
      payload: data.socialMediaMarketing,
      colsClass: "sm:grid-cols-3",
    },
  ];

  const renderTrendBadge = (trendPercent?: number) => {
    const val = typeof trendPercent === "number" ? trendPercent : 0;
    if (val > 0) {
      return (
        <span className="text-[10px] text-emerald-600 mt-0.5 font-semibold tabular-nums">
          ↗ +{val}% vs periode lalu
        </span>
      );
    }
    if (val < 0) {
      return (
        <span className="text-[10px] text-rose-600 mt-0.5 font-semibold tabular-nums">
          ↘ {val}% vs periode lalu
        </span>
      );
    }
    return (
      <span className="text-[10px] text-gray-400 mt-0.5 font-medium tabular-nums">
        0% vs periode lalu
      </span>
    );
  };

  const toggleRow = (key: string) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section
      className={
        embedded
          ? "space-y-6"
          : "bg-white border border-gray-200/90 rounded-xl p-5 sm:p-6 shadow-2xs space-y-6"
      }
    >
      {/* 1. Ringkasan Performa (Overview Total Skor) */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-gray-900">
            Ringkasan Performa
          </h3>
          <span className="text-[11px] font-medium text-gray-500">
            Periode {data.period} &bull; Skor Maks 100
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-gray-200/80 border border-gray-200/80 rounded-xl bg-gray-50/40 overflow-hidden">
          {rows.map((r) => (
            <div key={r.key} className="p-4 flex flex-col justify-between">
              <span className="text-xs font-semibold text-gray-600">
                {r.overviewLabel}
              </span>
              <p className="text-2xl font-extrabold text-gray-900 tabular-nums mt-1.5">
                {r.payload.score}
                <span className="text-xs font-semibold text-gray-400 ml-1">
                  / {r.payload.maxScore}
                </span>
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Ringkasan Performa Per-Divisi */}
      <div className="pt-4 border-t border-gray-100">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-gray-900">
            Ringkasan Performa Per-Divisi
          </h3>
        </div>

        <div className="space-y-6">
          {rows.map((row) => {
            const isExpanded = !!expanded[row.key];
            const members = row.payload?.members || [];
            const sup = row.payload?.supervisor;

            return (
              <div
                key={row.key}
                className="border-b border-gray-100 last:border-b-0 pb-6 last:pb-0"
              >
                {/* Division Title (tanpa kata Score) */}
                <h4 className="text-xs font-bold text-gray-700 mb-3">
                  {row.divisionName}
                </h4>

                {/* Division / Supervisor Summary Row */}
                <div className="bg-white rounded-lg p-2 hover:bg-gray-50/60 transition-colors">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                    {/* Left: Toggle + Supervisor */}
                    <div className="lg:col-span-3 flex items-center gap-2.5">
                      {members.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => toggleRow(row.key)}
                          className="p-1 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer shrink-0"
                          title={isExpanded ? "Tutup detail pegawai" : "Lihat per pegawai"}
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                      ) : (
                        <span className="w-6 shrink-0" aria-hidden="true" />
                      )}

                      <div className="w-9 h-9 rounded-full overflow-hidden bg-gray-100 border border-gray-200 shrink-0">
                        <img
                          src={safeAvatar(sup?.avatar)}
                          alt={sup?.name || row.divisionName}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-gray-900 truncate">
                          {sup?.name || row.divisionName}
                        </p>
                        <p className="text-[11px] text-gray-500 truncate">
                          {sup?.role || "Lead"}
                        </p>
                      </div>
                    </div>

                    {/* Right: Horizontal Metric Columns */}
                    <div className={`lg:col-span-9 grid grid-cols-2 ${row.colsClass} gap-4`}>
                      {row.payload.components.map((comp) => (
                        <div key={comp.label} className="flex flex-col">
                          <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                            {comp.label} ({comp.weight}%)
                          </span>
                          <span className="text-xs font-bold text-gray-900 mt-0.5 tabular-nums">
                            {comp.rawValue}
                          </span>
                          {renderTrendBadge(comp.trendPercent)}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Expanded Per-Pegawai Rows */}
                {isExpanded && members.length > 0 && (
                  <div className="mt-2 pl-6 sm:pl-8 space-y-2 border-l-2 border-teal-100 ml-3">
                    {members.map((member) => (
                      <div
                        key={member.id}
                        className="bg-gray-50/70 rounded-lg p-2.5 hover:bg-gray-100/70 transition-colors"
                      >
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                          <div className="lg:col-span-3 flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full overflow-hidden bg-white border border-gray-200 shrink-0">
                              <img
                                src={safeAvatar(member.avatar)}
                                alt={member.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-gray-900 truncate">
                                {member.name}
                              </p>
                              <p className="text-[11px] text-gray-500 truncate">
                                {member.role}
                              </p>
                            </div>
                          </div>

                          <div className={`lg:col-span-9 grid grid-cols-2 ${row.colsClass} gap-4`}>
                            {member.components.map((comp) => (
                              <div key={comp.label} className="flex flex-col">
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                                  {comp.label} ({comp.weight}%)
                                </span>
                                <span className="text-xs font-bold text-gray-900 mt-0.5 tabular-nums">
                                  {comp.rawValue}
                                </span>
                                {renderTrendBadge(comp.trendPercent)}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
