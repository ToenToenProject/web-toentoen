"use client";

import React, { useState } from "react";

export interface SmmInsightsChartData {
  totalViews30d: number;
  uniqueViewers30d: number;
  insightsSyncedAt?: string | null;
  daily: { date: string; views: number; viewers: number }[];
  byContentType: { stories: number; posts: number; reels: number; live: number };
}

export interface PlatformInsightsData {
  platform: string;
  handle: string;
  accountName: string;
  followers: number;
  followerGrowthPct: number;
  totalViews30d: number;
  uniqueViewers30d: number;
  likesCount: number;
  videoCount: number;
  insightsSyncedAt: string | null;
  daily: { date: string; views: number; viewers: number }[];
  byContentType: { stories: number; posts: number; reels: number; live: number };
}

interface SmAnalyticsTabProps {
  insightsChart: SmmInsightsChartData | null;
  insightsByPlatform?: Record<string, PlatformInsightsData> | null;
  onSync?: () => void;
  syncing?: boolean;
}

export const SmAnalyticsTab: React.FC<SmAnalyticsTabProps> = ({
  insightsChart,
  insightsByPlatform,
  onSync,
  syncing = false,
}) => {
  const [selectedPlatform, setSelectedPlatform] = useState<"instagram" | "facebook" | "tiktok">("instagram");
  const [chartSeries, setChartSeries] = useState<"both" | "views" | "viewers">("both");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const igData = insightsByPlatform?.instagram;
  const fbData = insightsByPlatform?.facebook;
  const ttData = insightsByPlatform?.tiktok;

  const activeData: PlatformInsightsData =
    selectedPlatform === "instagram"
      ? igData || {
          platform: "Instagram",
          handle: "",
          accountName: "Instagram",
          followers: 0,
          followerGrowthPct: 0,
          totalViews30d: insightsChart?.totalViews30d || 0,
          uniqueViewers30d: insightsChart?.uniqueViewers30d || 0,
          likesCount: 0,
          videoCount: 0,
          insightsSyncedAt: insightsChart?.insightsSyncedAt || null,
          daily: insightsChart?.daily || [],
          byContentType: insightsChart?.byContentType || { stories: 0, posts: 0, reels: 0, live: 0 },
        }
      : selectedPlatform === "facebook"
      ? fbData || {
          platform: "Facebook",
          handle: "",
          accountName: "Facebook",
          followers: 0,
          followerGrowthPct: 0,
          totalViews30d: 0,
          uniqueViewers30d: 0,
          likesCount: 0,
          videoCount: 0,
          insightsSyncedAt: null,
          daily: [],
          byContentType: { stories: 0, posts: 0, reels: 0, live: 0 },
        }
      : ttData || {
          platform: "Tiktok",
          handle: "",
          accountName: "TikTok",
          followers: 0,
          followerGrowthPct: 0,
          totalViews30d: 0,
          uniqueViewers30d: 0,
          likesCount: 0,
          videoCount: 0,
          insightsSyncedAt: null,
          daily: [],
          byContentType: { stories: 0, posts: 0, reels: 0, live: 0 },
        };

  const daily = activeData.daily || [];
  const totalViews = activeData.totalViews30d || 0;
  const uniqueViewers = activeData.uniqueViewers30d || 0;
  const byType = activeData.byContentType || { stories: 0, posts: 0, reels: 0, live: 0 };

  const effectiveSeries =
    selectedPlatform === "tiktok" && chartSeries === "both" ? "views" : chartSeries;

  const rawMax = Math.max(
    10,
    ...daily.map((d) =>
      effectiveSeries === "views"
        ? d.views
        : effectiveSeries === "viewers"
        ? d.viewers
        : Math.max(d.views, d.viewers)
    )
  );
  const maxVal = Math.ceil(rawMax / 5) * 5;

  // Cartesian coordinate chart geometry
  const svgWidth = 780;
  const svgHeight = 260;
  const padLeft = 50;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 40;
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
  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const xTickIndices =
    daily.length > 0
      ? Array.from(
          new Set([
            0,
            Math.floor((daily.length - 1) * 0.25),
            Math.floor((daily.length - 1) * 0.5),
            Math.floor((daily.length - 1) * 0.75),
            daily.length - 1,
          ])
        ).filter((i) => i >= 0 && i < daily.length)
      : [];

  return (
    <div className="space-y-5">
      {/* Platform Switcher: Instagram vs TikTok (Terpisah) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-xl border border-gray-200/90 p-3.5 shadow-2xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedPlatform("instagram");
              setHoveredIdx(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              selectedPlatform === "instagram"
                ? "bg-gradient-to-r from-pink-500 to-amber-500 text-white shadow-xs"
                : "bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100"
            }`}
          >
            <span>Instagram</span>
            {igData?.handle && (
              <span className="opacity-90 font-medium text-[11px]">{igData.handle}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedPlatform("facebook");
              setHoveredIdx(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              selectedPlatform === "facebook"
                ? "bg-[#1877F2] text-white shadow-xs"
                : "bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100"
            }`}
          >
            <span>Facebook</span>
            {fbData?.handle && (
              <span className="opacity-90 font-medium text-[11px]">{fbData.handle}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedPlatform("tiktok");
              setHoveredIdx(null);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
              selectedPlatform === "tiktok"
                ? "bg-gray-900 text-white shadow-xs"
                : "bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100"
            }`}
          >
            <span>TikTok</span>
            {ttData?.handle && (
              <span className="opacity-90 font-medium text-[11px]">{ttData.handle}</span>
            )}
          </button>
        </div>

        <span className="text-[11px] text-gray-500 font-medium">
          Data analitik ditampilkan terpisah per platform (tidak digabung).
        </span>
      </div>

      {/* Platform KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-gray-200/90 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              {selectedPlatform === "instagram"
                ? "IG VIEWS (30 HARI)"
                : selectedPlatform === "facebook"
                ? "FB IMPRESSIONS / VIEWS (30 HARI)"
                : "TIKTOK VIDEO VIEWS (30 HARI)"}
            </span>
            <span className="w-2 h-2 rounded-full bg-[#00A896]" />
          </div>
          <div className="text-2xl font-bold text-gray-900 tracking-tight tabular-nums mt-1">
            {totalViews.toLocaleString("id-ID")}
          </div>
          <span className="text-xs text-gray-500 block mt-1">
            {selectedPlatform === "instagram"
              ? "Total tayangan Story, Post, & Reels 30 hari"
              : selectedPlatform === "facebook"
              ? "Total tayangan / impresi Halaman Facebook 30 hari"
              : "Total tayangan video yang dipublish 30 hari"}
          </span>
        </div>

        {selectedPlatform === "instagram" || selectedPlatform === "facebook" ? (
          <div className="bg-white rounded-xl border border-gray-200/90 p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                {selectedPlatform === "instagram" ? "IG UNIQUE VIEWERS (30 HARI)" : "FB UNIQUE VIEWERS (30 HARI)"}
              </span>
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
            </div>
            <div className="text-2xl font-bold text-gray-900 tracking-tight tabular-nums mt-1">
              {uniqueViewers.toLocaleString("id-ID")}
            </div>
            <span className="text-xs text-gray-500 block mt-1">
              Akun unik (Reach) dalam 30 hari terakhir
            </span>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200/90 p-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                TIKTOK LIKES &amp; VIDEO
              </span>
              <span className="w-2 h-2 rounded-full bg-rose-500" />
            </div>
            <div className="text-2xl font-bold text-gray-900 tracking-tight tabular-nums mt-1">
              {(activeData.likesCount || 0).toLocaleString("id-ID")}
            </div>
            <span className="text-xs text-gray-500 block mt-1">
              Dari {(activeData.videoCount || 0).toLocaleString("id-ID")} total video di akun
            </span>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-200/90 p-4 shadow-2xs">
          <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">
            FOLLOWERS ({selectedPlatform === "instagram" ? "INSTAGRAM" : selectedPlatform === "facebook" ? "FACEBOOK" : "TIKTOK"})
          </span>
          <div className="text-2xl font-bold text-gray-900 tracking-tight tabular-nums mt-1">
            {(activeData.followers || 0).toLocaleString("id-ID")}
          </div>
          <span
            className={`text-xs font-semibold block mt-1 ${
              (activeData.followerGrowthPct || 0) >= 0 ? "text-emerald-600" : "text-rose-500"
            }`}
          >
            {(activeData.followerGrowthPct || 0) >= 0 ? "+" : ""}
            {activeData.followerGrowthPct || 0}% pertumbuhan (30 hari)
          </span>
        </div>
      </div>

      {/* Coordinate Line Graph */}
      <div className="bg-white rounded-xl border border-gray-200/90 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900">
              Grafik Garis Koordinat — {selectedPlatform === "instagram" ? "Instagram" : selectedPlatform === "facebook" ? "Facebook" : "TikTok"}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {activeData.insightsSyncedAt
                ? `Terakhir disinkronkan: ${new Date(activeData.insightsSyncedAt).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}`
                : "Sumbu X = Tanggal, Sumbu Y = Jumlah Views / Viewers"}
            </p>
          </div>

          {(selectedPlatform === "instagram" || selectedPlatform === "facebook") && (
            <div className="inline-flex items-center bg-gray-100 p-0.5 rounded-lg self-start sm:self-auto">
              {(
                [
                  { id: "both", label: "Views & Viewers" },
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
          )}
        </div>

        {daily.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-gray-200 rounded-xl bg-gray-50/60">
            <p className="text-xs font-semibold text-gray-600">
              Belum ada data koordinat harian untuk {selectedPlatform === "instagram" ? "Instagram" : selectedPlatform === "facebook" ? "Facebook" : "TikTok"}.
            </p>
            <p className="text-[11px] text-gray-400 mt-1">
              {selectedPlatform === "tiktok"
                ? "Pastikan scope user.info.stats & video.list aktif di TikTok Developer Portal, lalu klik Sync Insights."
                : "Klik tombol Sync Insights untuk menarik data views & viewers harian 30 hari terakhir."}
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
            {/* Coordinate Tooltip Bar */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-gray-50 border border-gray-200/80 rounded-lg text-xs">
              {hoveredItem ? (
                <div className="flex flex-wrap items-center gap-4">
                  <span className="font-bold text-gray-800">
                    Koordinat ({formatShortDate(hoveredItem.date)})
                  </span>
                  {(effectiveSeries === "both" || effectiveSeries === "views") && (
                    <span className="text-[#00A896] font-semibold">
                      Y (Views): {hoveredItem.views.toLocaleString("id-ID")}
                    </span>
                  )}
                  {(selectedPlatform === "instagram" || selectedPlatform === "facebook") &&
                    (effectiveSeries === "both" || effectiveSeries === "viewers") && (
                      <span className="text-indigo-600 font-semibold">
                        Y (Viewers): {hoveredItem.viewers.toLocaleString("id-ID")}
                      </span>
                    )}
                </div>
              ) : (
                <span className="text-gray-500">
                  Arahkan kursor ke titik koordinat pada grafik untuk melihat detail nilai (X, Y).
                </span>
              )}
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 text-[#00A896]">
                  <span className="w-2.5 h-0.5 bg-[#00A896] inline-block" /> Views
                </span>
                {(selectedPlatform === "instagram" || selectedPlatform === "facebook") && (
                  <span className="inline-flex items-center gap-1 text-indigo-600">
                    <span className="w-2.5 h-0.5 bg-indigo-500 inline-block" /> Viewers
                  </span>
                )}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-64 select-none"
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {/* Vertical coordinate gridlines + X ticks */}
                {xTickIndices.map((idx) => {
                  const x = getX(idx);
                  return (
                    <g key={`x-${idx}`}>
                      <line
                        x1={x}
                        y1={padTop}
                        x2={x}
                        y2={padTop + plotH}
                        stroke="#F3F4F6"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                      <line
                        x1={x}
                        y1={padTop + plotH}
                        x2={x}
                        y2={padTop + plotH + 4}
                        stroke="#9CA3AF"
                        strokeWidth={1}
                      />
                      <text
                        x={x}
                        y={padTop + plotH + 17}
                        textAnchor={idx === 0 ? "start" : idx === daily.length - 1 ? "end" : "middle"}
                        className="fill-gray-500 text-[10px] font-medium"
                      >
                        {formatShortDate(daily[idx].date)}
                      </text>
                    </g>
                  );
                })}

                {/* Horizontal coordinate gridlines + Y ticks */}
                {yTicks.map((ratio, idx) => {
                  const y = padTop + plotH * (1 - ratio);
                  const val = Math.round(maxVal * ratio);
                  return (
                    <g key={`y-${idx}`}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={svgWidth - padRight}
                        y2={y}
                        stroke={ratio === 0 ? "#9CA3AF" : "#E5E7EB"}
                        strokeDasharray={ratio === 0 ? undefined : "3 3"}
                        strokeWidth={1}
                      />
                      <line
                        x1={padLeft - 4}
                        y1={y}
                        x2={padLeft}
                        y2={y}
                        stroke="#9CA3AF"
                        strokeWidth={1}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        className="fill-gray-500 text-[10px] font-medium tabular-nums"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Solid Cartesian Axes (Y-axis & X-axis) */}
                <line
                  x1={padLeft}
                  y1={padTop}
                  x2={padLeft}
                  y2={padTop + plotH}
                  stroke="#9CA3AF"
                  strokeWidth={1.2}
                />
                <line
                  x1={padLeft}
                  y1={padTop + plotH}
                  x2={svgWidth - padRight}
                  y2={padTop + plotH}
                  stroke="#9CA3AF"
                  strokeWidth={1.2}
                />

                {/* Axis labels */}
                <text
                  x={padLeft + plotW / 2}
                  y={svgHeight - 4}
                  textAnchor="middle"
                  className="fill-gray-400 text-[10px] font-semibold"
                >
                  Tanggal (Sumbu X)
                </text>

                {/* Coordinate Lines */}
                {(selectedPlatform === "instagram" || selectedPlatform === "facebook") &&
                  (effectiveSeries === "both" || effectiveSeries === "viewers") && (
                    <path
                      d={buildPath("viewers")}
                      fill="none"
                      stroke="#6366F1"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                {(effectiveSeries === "both" || effectiveSeries === "views") && (
                  <path
                    d={buildPath("views")}
                    fill="none"
                    stroke="#00A896"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Coordinate Points & Crosshair on Hover */}
                {daily.map((d, i) => {
                  const cx = getX(i);
                  const cyViews = getY(d.views);
                  const cyViewers = getY(d.viewers);
                  const isHovered = hoveredIdx === i;
                  return (
                    <g key={d.date}>
                      {isHovered && (
                        <>
                          <line
                            x1={cx}
                            y1={padTop}
                            x2={cx}
                            y2={padTop + plotH}
                            stroke="#6B7280"
                            strokeDasharray="3 3"
                            strokeWidth={1}
                          />
                          {(effectiveSeries === "both" || effectiveSeries === "views") && (
                            <line
                              x1={padLeft}
                              y1={cyViews}
                              x2={cx}
                              y2={cyViews}
                              stroke="#00A896"
                              strokeDasharray="3 3"
                              strokeWidth={1}
                            />
                          )}
                        </>
                      )}
                      {(effectiveSeries === "both" || effectiveSeries === "views") && (
                        <circle
                          cx={cx}
                          cy={cyViews}
                          r={isHovered ? 5 : 2.8}
                          fill="#FFFFFF"
                          stroke="#00A896"
                          strokeWidth={2}
                        />
                      )}
                      {(selectedPlatform === "instagram" || selectedPlatform === "facebook") &&
                        (effectiveSeries === "both" || effectiveSeries === "viewers") && (
                          <circle
                            cx={cx}
                            cy={cyViewers}
                            r={isHovered ? 5 : 2.5}
                            fill="#FFFFFF"
                            stroke="#6366F1"
                            strokeWidth={2}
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
              </svg>
            </div>
          </div>
        )}
      </div>

      {/* Views by Content Type (Instagram) */}
      {selectedPlatform === "instagram" && (
        <div className="bg-white rounded-xl border border-gray-200/90 p-5 shadow-2xs">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-900">
              Views berdasarkan Tipe Konten (Instagram)
            </h3>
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
      )}
    </div>
  );
};
