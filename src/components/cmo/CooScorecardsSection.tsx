"use client";

import React, { useEffect, useState } from "react";
import { BASE_URL } from "@/constants/api/admin/login";
import { Skeleton } from "@/components/ui/Skeleton";
import { Headphones, Store, Megaphone, Award } from "lucide-react";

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
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-pulse">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="bg-white border border-gray-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-44 rounded" />
              <Skeleton className="h-7 w-16 rounded-lg" />
            </div>
            <Skeleton className="h-2 w-full rounded-full" />
            <div className="space-y-2.5 pt-1">
              {Array.from({ length: 4 }).map((__, rIdx) => (
                <div key={rIdx} className="flex justify-between items-center">
                  <Skeleton className="h-3 w-36 rounded" />
                  <Skeleton className="h-3 w-16 rounded" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!data) return null;

  const cards = [
    {
      key: "support",
      title: "Customer Support Score",
      icon: Headphones,
      accent: "text-teal-600 bg-teal-50",
      barColor: "bg-[#00A896]",
      payload: data.customerSupport,
    },
    {
      key: "sales",
      title: "Sales & Merchant Partnership Score",
      icon: Store,
      accent: "text-emerald-600 bg-emerald-50",
      barColor: "bg-emerald-500",
      payload: data.salesPartnership,
    },
    {
      key: "social",
      title: "Social Media Marketing Score",
      icon: Megaphone,
      accent: "text-cyan-600 bg-cyan-50",
      barColor: "bg-cyan-500",
      payload: data.socialMediaMarketing,
    },
  ];

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-[#00A896]" />
          <h2 className="text-sm font-bold text-gray-800">
            Executive Performance Scorecards
          </h2>
        </div>
        <span className="text-[11px] font-medium text-gray-500">
          Periode {data.period} • Maks 100
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          const score = card.payload?.score ?? 0;
          const maxScore = card.payload?.maxScore ?? 100;

          return (
            <div
              key={card.key}
              className="bg-white border border-gray-200/90 rounded-xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${card.accent}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold text-gray-900 leading-snug">
                      {card.title}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xl sm:text-2xl font-extrabold text-gray-900">
                      {score}
                    </span>
                    <span className="text-xs font-semibold text-gray-400">
                      /{maxScore}
                    </span>
                  </div>
                </div>

                <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${card.barColor}`}
                    style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1 border-t border-gray-100">
                {card.payload.components.map((comp) => (
                  <div
                    key={comp.label}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-gray-700 font-medium truncate">
                        {comp.label}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 shrink-0">
                        {comp.weight}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-gray-500 font-mono">
                        {comp.rawValue}
                      </span>
                      <span className="text-xs font-bold text-teal-700 w-9 text-right">
                        {comp.normalizedScore}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
