"use client";

import React, { useState } from "react";

export interface SmmInsightsChartData {
  totalViews30d: number;
  uniqueViewers30d: number;
  insightsSyncedAt?: string | null;
  daily: { date: string; views: number; viewers: number }[];
  byContentType: { stories: number; posts: number; reels: number; live: number };
}

interface SmAnalyticsTabProps {
  insightsChart: SmmInsightsChartData | null;
  onSync?: () => void;
  syncing?: boolean;
}

export const SmAnalyticsTab: React.FC<SmAnalyticsTabProps> = ({
  insightsChart,
  onSync,
  syncing = false,
}) => {
  const [chartSeries, setChartSeries] = useState<"both" | "views" | "viewers">("both");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const daily = insightsChart?.daily || [];
  const totalViews = insightsChart?.totalViews30d || 0;
  const uniqueViewers = insightsChart?.uniqueViewers30d || 0;
  const byType = insightsChart?.byContentType || { stories: 0, posts: 0, reels: 0, live: 0 };

  const maxVal = Math.max(
    10,
    ...daily.map((d) =>
      chartSeries === "views"
        ? d.views
        : chartSeries === "viewers"
        ? d.viewers
        : Math.max(d.views, d.viewers)
    )
  );

  const svgWidth = 760;
  const svgHeight = 230;
  const padLeft = 42;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 28;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const getX = (idx: number) =>
    daily.length <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (daily.length - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const buildPath = (key: "views" | "viewers") => {
    if (daily.length === 0) return "";
    return daily
      .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(d[key]).toFixed(1)}`)
      .join(" ");
  };

  const formatShortDate = (iso: string) => {
    const dt = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
  };

  const contentRows = [
    { label: "Stories", value: byType.stories, color: "bg-[#00A896]" },
    { label: "Posts", value: byType.posts, color: "bg-teal-400" },
    { label: "Reels", value: byType.reels, color: "bg-indigo-500" },
    { label: "Live videos", value: byType.live, color: "bg-amber-500" },
  ];
  const contentTotal = Math.max(
    1,
    contentRows.reduce((acc, r) => acc + r.value, 0)
  );

  const hoveredItem = hoveredIdx !== null && daily[hoveredIdx] ? daily[hoveredIdx] : null;

  return (
    <div className="space-y-5">
      {/* Summary Header Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-gray-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              VIEWS (30 HARI TERAKHIR)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-700">
              <span className="w-2 h-2 rounded-full bg-[#00A896]" />
              Views
            </span>
          </div>
          <div className="text-2xl font-bold text-gray-900 tracking-tight tabular-nums mt-1">
            {totalViews.toLocaleString("id-ID")}
          </div>
          <span className="text-xs text-gray-500 block mt-1">
            Akumulasi tayangan konten &amp; story akun terhubung
          </span>
        </div>

        <div className="bg-white rounded-xl border border-gray-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              UNIQUE VIEWERS (30 HARI TERAKHIR)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700">
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
              Viewers
            </span>
          </div>
          <div className="text-2xl font-bold text-gray-900 tracking-tight tabular-nums mt-1">
            {uniqueViewers.toLocaleString("id-ID")}
          </div>
          <span className="text-xs text-gray-500 block mt-1">
            Akun unik yang melihat konten dalam 30 hari terakhir
          </span>
        </div>
      </div>

      {/* Daily Performance Line Chart */}
      <div className="bg-white rounded-xl border border-gray-200/90 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Grafik Performa Harian (30 Hari)
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {insightsChart?.insightsSyncedAt
                ? `Terakhir disinkronkan: ${new Date(insightsChart.insightsSyncedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}`
                : "Data ditarik langsung dari Meta Graph API Insights"}
            </p>
          </div>

          <div className="inline-flex items-center bg-gray-100 p-0.5 rounded-lg self-start sm:self-auto">
            {(
              [
                { id: "both", label: "Semua" },
                { id: "views", label: "Views" },
                { id: "viewers", label: "Viewers" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChartSeries(opt.id)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  chartSeries === opt.id
                    ? "bg-white text-gray-900 shadow-2xs"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {daily.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-gray-200 rounded-xl bg-gray-50/60">
            <p className="text-xs font-semibold text-gray-600">
              Belum ada data grafik harian 30 hari yang tersinkronisasi.
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              Klik tombol Sync Insights untuk menarik data views &amp; viewers harian terbaru dari Instagram/Meta.
            </p>
            {onSync && (
              <button
                type="button"
                disabled={syncing}
                onClick={onSync}
                className="mt-3 px-3.5 py-1.5 bg-[#00A896] hover:bg-[#008f80] disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {syncing ? "Menyinkronkan..." : "Sync Insights Sekarang"}
              </button>
            )}
          </div>
        ) : (
          <div className="relative">
            {hoveredItem && (
              <div className="mb-2 flex flex-wrap items-center gap-4 px-3 py-1.5 bg-gray-50 border border-gray-200/80 rounded-lg text-xs">
                <span className="font-bold text-gray-800">{formatShortDate(hoveredItem.date)}</span>
                <span className="text-[#00A896] font-semibold">
                  Views: {hoveredItem.views.toLocaleString("id-ID")}
                </span>
                <span className="text-indigo-600 font-semibold">
                  Viewers: {hoveredItem.viewers.toLocaleString("id-ID")}
                </span>
              </div>
            )}

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-56 select-none"
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {/* Horizontal gridlines */}
                {[0, 0.5, 1].map((ratio, idx) => {
                  const y = padTop + plotH * (1 - ratio);
                  const val = Math.round(maxVal * ratio);
                  return (
                    <g key={idx}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke="#E5E7EB"
                        strokeDasharray={ratio === 0 ? undefined : "3 3"}
                        strokeWidth={1}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-gray-400 text-[10px] font-medium"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Lines */}
                {(chartSeries === "both" || chartSeries === "viewers") && (
                  <path
                    d={buildPath("viewers")}
                    fill="none"
                    stroke="#6366F1"
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {(chartSeries === "both" || chartSeries === "views") && (
                  <path
                    d={buildPath("views")}
                    fill="none"
                    stroke="#00A896"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Hover points & vertical guide */}
                {daily.map((d, i) => {
                  const cx = getX(i);
                  const isHovered = hoveredIdx === i;
                  return (
                    <g key={d.date}>
                      {isHovered && (
                        <line
                          x1={cx}
                          y1={padTop}
                          x2={cx}
                          y2={padTop + plotH}
                          stroke="#9CA3AF"
                          strokeDasharray="2 2"
                          strokeWidth={1}
                        />
                      )}
                      {(chartSeries === "both" || chartSeries === "views") && (
                        <circle
                          cx={cx}
                          cy={getY(d.views)}
                          r={isHovered ? 4.5 : 2}
                          fill="#00A896"
                        />
                      )}
                      {(chartSeries === "both" || chartSeries === "viewers") && (
                        <circle
                          cx={cx}
                          cy={getY(d.viewers)}
                          r={isHovered ? 4.5 : 2}
                          fill="#6366F1"
                        />
                      )}
                      <rect
                        x={cx - plotW / Math.max(1, daily.length * 2)}
                        y={padTop}
                        width={plotW / Math.max(1, daily.length)}
                        height={plotH}
                        fill="transparent"
                        onMouseEnter={() => setHoveredIdx(i)}
                      />
                    </g>
                  );
                })}

                {/* X-axis dates (start, middle, end) */}
                {[0, Math.floor((daily.length - 1) / 2), daily.length - 1]
                  .filter((v, idx, arr) => v >= 0 && arr.indexOf(v) === idx)
                  .map((idx) => (
                    <text
                      key={idx}
                      x={getX(idx)}
                      y={svgHeight - 6}
                      textAnchor={idx === 0 ? "start" : idx === daily.length - 1 ? "end" : "middle"}
                      className="fill-gray-400 text-[10px] font-medium"
                    >
                      {formatShortDate(daily[idx].date)}
                    </text>
                  ))}
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* Views by Content Type */}
      <div className="bg-white rounded-xl border border-gray-200/90 p-5 shadow-2xs">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-gray-900">Views berdasarkan Tipe Konten</h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Distribusi tayangan 30 hari terakhir (Stories, Posts, Reels, Live)
          </p>
        </div>

        <div className="space-y-3.5">
          {contentRows.map((row) => {
            const pct = Math.round((row.value / contentTotal) * 100);
            return (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-gray-700">{row.label}</span>
                  <span className="font-bold text-gray-900 tabular-nums">
                    {row.value.toLocaleString("id-ID")}{" "}
                    <span className="text-gray-400 font-medium">({pct}%)</span>
                  </span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${row.color}`}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
