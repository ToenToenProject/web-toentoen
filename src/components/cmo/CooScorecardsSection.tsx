"use client";

import React, { useEffect, useState } from "react";
import { BASE_URL } from "@/constants/api/admin/login";
import { Skeleton } from "@/components/ui/Skeleton";
import { Headphones, Store, Megaphone } from "lucide-react";

interface ScoreComponentItem {
  label: string;
  weight: number;
  rawValue: string;
  normalizedScore: number;
}

interface ScoreCategory {
  score: number;
  maxScore: number;
  components: ScoreComponentItem[];
}

interface CooScoresResponse {
  period: string;
  customerSupport: ScoreCategory;
  salesPartnership: ScoreCategory;
  socialMediaMarketing: ScoreCategory;
}

export const CooScorecardsSection: React.FC = () => {
  const [data, setData] = useState<CooScoresResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

    fetch(`${BASE_URL}/cmo/coo-scores`, {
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
  }, []);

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
      divisionName: "Customer Support Score",
      subtitle: "Skor Maksimal 100",
      icon: Headphones,
      payload: data.customerSupport,
      colsClass: "sm:grid-cols-4",
    },
    {
      key: "sales",
      divisionName: "Sales & Merchant Partnership Score",
      subtitle: "Skor Maksimal 100",
      icon: Store,
      payload: data.salesPartnership,
      colsClass: "sm:grid-cols-5",
    },
    {
      key: "social",
      divisionName: "Social Media Marketing Score",
      subtitle: "Skor Maksimal 100",
      icon: Megaphone,
      payload: data.socialMediaMarketing,
      colsClass: "sm:grid-cols-3",
    },
  ];

  return (
    <section className="bg-white border border-gray-200/90 rounded-xl p-5 sm:p-6 shadow-2xs">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-sm font-bold text-gray-900">
          Ringkasan Skor Eksekutif (COO)
        </h3>
        <span className="text-[11px] font-medium text-gray-500">
          Periode {data.period}
        </span>
      </div>

      <div className="space-y-6">
        {rows.map((row) => {
          const Icon = row.icon;
          const score = row.payload?.score ?? 0;
          const maxScore = row.payload?.maxScore ?? 100;

          return (
            <div
              key={row.key}
              className="border-b border-gray-100 last:border-b-0 pb-6 last:pb-0"
            >
              {/* Division Title (persis seperti Ringkasan Performa) */}
              <h4 className="text-xs font-bold text-gray-700 mb-3">
                {row.divisionName}
              </h4>

              {/* Horizontal Row */}
              <div className="bg-white rounded-lg p-2 hover:bg-gray-50/60 transition-colors">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  {/* Left: Score Summary & Icon */}
                  <div className="lg:col-span-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-teal-50 border border-teal-200/70 flex items-center justify-center shrink-0 text-[#00A896]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1">
                        <span className="text-base font-extrabold text-gray-900">
                          {score}
                        </span>
                        <span className="text-[11px] font-semibold text-gray-400">
                          / {maxScore}
                        </span>
                      </div>
                      <div className="w-full max-w-[140px] h-1.5 bg-gray-100 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-[#00A896] rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right: Horizontal Metric Columns */}
                  <div className={`lg:col-span-9 grid grid-cols-2 ${row.colsClass} gap-4`}>
                    {row.payload.components.map((comp) => (
                      <div key={comp.label} className="flex flex-col">
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                          {comp.label} ({comp.weight}%)
                        </span>
                        <span className="text-xs font-bold text-gray-900 mt-0.5">
                          {comp.rawValue}
                        </span>
                        <span className="text-[10px] text-emerald-600 mt-0.5 font-medium">
                          Skor {comp.normalizedScore}/100
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
