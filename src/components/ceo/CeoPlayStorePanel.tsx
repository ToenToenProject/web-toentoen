"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Download,
  MessageSquareReply,
  RefreshCw,
  Send,
  Smartphone,
  Star,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  playStoreService,
  type PlayStoreAppKey,
  type PlayStoreOverviewResult,
  type PlayStoreReviewItem,
} from "@/services/playStoreService";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { AdminPagination } from "@/components/admin/ui/AdminTable";

export const CeoPlayStorePanel: React.FC = () => {
  const [appKey, setAppKey] = useState<PlayStoreAppKey>("customer");
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [overview, setOverview] = useState<PlayStoreOverviewResult | null>(null);
  const [reviews, setReviews] = useState<PlayStoreReviewItem[]>([]);
  const [versions, setVersions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Review filters & pagination
  const [ratingFilter, setRatingFilter] = useState("all");
  const [versionFilter, setVersionFilter] = useState("all");
  const [replyFilter, setReplyFilter] = useState<"all" | "replied" | "unreplied">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewLimit, setReviewLimit] = useState(10);

  // Reply state
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyTextMap, setReplyTextMap] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);
  const [replyFeedback, setReplyFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ov, rev] = await Promise.all([
        playStoreService.getOverview(appKey, days),
        playStoreService.listReviews(appKey, { limit: 100 }),
      ]);
      setOverview(ov);
      setReviews(rev.items || []);
      setVersions(rev.versions || []);
    } catch (e: any) {
      setError(e?.message || "Failed to load Google Play Store analytics.");
    } finally {
      setLoading(false);
    }
  }, [appKey, days]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      if (ratingFilter !== "all" && r.starRating !== Number(ratingFilter)) return false;
      if (versionFilter !== "all" && r.appVersionName !== versionFilter) return false;
      if (replyFilter === "replied" && !r.reply) return false;
      if (replyFilter === "unreplied" && r.reply) return false;
      if (q) {
        const hay = `${r.authorName} ${r.comment} ${r.device || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reviews, ratingFilter, versionFilter, replyFilter, searchQuery]);

  const totalReviews = filteredReviews.length;
  const totalPages = Math.max(1, Math.ceil(totalReviews / reviewLimit));
  const safePage = Math.min(reviewPage, totalPages);
  const pagedReviews = filteredReviews.slice((safePage - 1) * reviewLimit, safePage * reviewLimit);

  const handleSubmitReply = async (reviewId: string) => {
    const text = (replyTextMap[reviewId] || "").trim();
    if (!text) return;
    setReplyBusyId(reviewId);
    try {
      const res = await playStoreService.replyToReview(appKey, reviewId, text);
      setReviews((prev) =>
        prev.map((item) =>
          item.reviewId === reviewId
            ? { ...item, reply: { text: res.replyText, lastModifiedAt: res.lastEditedAt } }
            : item
        )
      );
      setReplyOpenId(null);
      setReplyFeedback({ type: "ok", text: "Reply posted to Google Play Store." });
      setTimeout(() => setReplyFeedback(null), 4000);
    } catch (e: any) {
      setReplyFeedback({ type: "err", text: e?.message || "Failed to post reply." });
      setTimeout(() => setReplyFeedback(null), 5000);
    } finally {
      setReplyBusyId(null);
    }
  };

  const series = overview?.series || [];
  const maxDailyVal = Math.max(
    10,
    ...series.map((p) => Math.max(p.dailyInstalls, p.dailyUninstalls))
  );

  return (
    <div className="space-y-5">
      {/* Top Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-gray-200 p-1 shadow-2xs w-fit">
          {(
            [
              { key: "customer", label: "ToenToen Customer" },
              { key: "merchant", label: "ToenToen Merchant" },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setAppKey(item.key);
                setReviewPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                appKey === item.key
                  ? "bg-[#00A896] text-white shadow-2xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white border border-gray-200 p-1 shadow-2xs">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  days === d
                    ? "bg-gray-900 text-white"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {d} Days
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Configuration Notice when Play Console env vars are not yet configured */}
      {overview && !overview.configured && (
        <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-4 flex items-start gap-3 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Google Play Console Integration Not Configured Yet</p>
            <p className="text-amber-800 leading-relaxed">
              Set the following environment variables on the backend server to stream live installs, ratings, and
              Play Store reviews for <strong>{overview.appLabel}</strong>:
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {overview.missingConfig.map((envKey) => (
                <code
                  key={envKey}
                  className="px-2 py-0.5 rounded bg-white border border-amber-200 font-mono text-[11px] text-amber-900"
                >
                  {envKey}
                </code>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4-Column KPI Summary */}
      <div className="bg-white border border-gray-200/90 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-gray-100 shadow-2xs">
        <div className="p-4 sm:px-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              Total Installs
            </span>
            <Download className="w-4 h-4 text-[#00A896]" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
            {(overview?.summary.totalInstalls ?? 0).toLocaleString("en-US")}
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            +{overview?.summary.periodInstalls.toLocaleString("en-US") ?? 0} in last {days}d
          </p>
        </div>

        <div className="p-4 sm:px-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              Active Devices
            </span>
            <Smartphone className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
            {(overview?.summary.activeDevices ?? 0).toLocaleString("en-US")}
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {overview?.packageName || "Package not set"}
          </p>
        </div>

        <div className="p-4 sm:px-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              Net Growth ({days}d)
            </span>
            {(overview?.summary.netPeriodInstalls ?? 0) >= 0 ? (
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            ) : (
              <TrendingDown className="w-4 h-4 text-rose-500" />
            )}
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
            {(overview?.summary.netPeriodInstalls ?? 0) >= 0 ? "+" : ""}
            {(overview?.summary.netPeriodInstalls ?? 0).toLocaleString("en-US")}
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {overview?.summary.periodUninstalls.toLocaleString("en-US") ?? 0} uninstalls
          </p>
        </div>

        <div className="p-4 sm:px-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              Average Rating
            </span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
          </div>
          <p className="text-2xl font-bold text-gray-900 tabular-nums mt-1">
            {(overview?.summary.averageRating ?? 0).toFixed(2)}
            <span className="text-xs font-medium text-gray-400 ml-1">/ 5.0</span>
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {overview?.summary.totalRatings ?? 0} recent reviews
          </p>
        </div>
      </div>

      {/* Charts Row: Installs vs Uninstalls Trend + Star Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Daily Installs vs Uninstalls ({days} Days)
              </h3>
              <p className="text-[11px] text-gray-500">
                Source: Google Play Console Bulk Export
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-gray-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#00A896]" />
                Installs
              </span>
              <span className="inline-flex items-center gap-1.5 text-gray-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-400" />
                Uninstalls
              </span>
            </div>
          </div>

          {series.length === 0 ? (
            <div className="h-52 rounded-xl bg-gray-50/70 border border-dashed border-gray-200 flex items-center justify-center text-xs text-gray-400">
              No daily install data available yet for this period.
            </div>
          ) : (
            <div className="relative h-56 pt-4">
              <div className="h-44 flex items-end gap-1 border-b border-gray-200 pb-1">
                {series.map((pt, idx) => {
                  const installPct = Math.round((pt.dailyInstalls / maxDailyVal) * 100);
                  const uninstallPct = Math.round((pt.dailyUninstalls / maxDailyVal) * 100);
                  return (
                    <div
                      key={pt.date}
                      onMouseEnter={() => setHoverIdx(idx)}
                      onMouseLeave={() => setHoverIdx(null)}
                      className="flex-1 h-full flex items-end justify-center gap-0.5 group relative cursor-pointer"
                    >
                      <div
                        style={{ height: `${Math.max(2, installPct)}%` }}
                        className="w-1/2 max-w-[10px] rounded-t bg-[#00A896] group-hover:bg-[#008f80] transition-all"
                      />
                      <div
                        style={{ height: `${Math.max(1, uninstallPct)}%` }}
                        className="w-1/2 max-w-[10px] rounded-t bg-rose-400/85 group-hover:bg-rose-500 transition-all"
                      />
                      {hoverIdx === idx && (
                        <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-lg bg-gray-900 text-white px-2.5 py-1.5 text-[10px] shadow-lg pointer-events-none">
                          <div className="font-mono font-bold">{pt.date}</div>
                          <div>Installs: {pt.dailyInstalls}</div>
                          <div>Uninstalls: {pt.dailyUninstalls}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-gray-400 mt-1.5">
                <span>{series[0]?.date}</span>
                <span>{series[Math.floor(series.length / 2)]?.date}</span>
                <span>{series[series.length - 1]?.date}</span>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-gray-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Rating Breakdown</h3>
            <p className="text-[11px] text-gray-500">Star distribution across recent reviews</p>
          </div>
          <div className="space-y-3 pt-1">
            {(overview?.starDistribution || [5, 4, 3, 2, 1].map((s) => ({ stars: s, count: 0, percentage: 0 }))).map(
              (row) => (
                <div key={row.stars} className="flex items-center gap-2.5 text-xs">
                  <span className="w-8 font-semibold text-gray-700 inline-flex items-center gap-0.5 shrink-0">
                    {row.stars}
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
                    <div
                      style={{ width: `${row.percentage}%` }}
                      className="h-full rounded-full bg-amber-400 transition-all duration-300"
                    />
                  </div>
                  <span className="w-12 text-right font-mono text-[11px] text-gray-500 tabular-nums">
                    {row.count}
                  </span>
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* Reviews & Developer Reply Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Play Store User Reviews</h3>
              <p className="text-[11px] text-gray-500">
                Filter ratings, inspect device versions, and reply directly to users on Google Play.
              </p>
            </div>
            {replyFeedback && (
              <span
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  replyFeedback.type === "ok"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-rose-50 text-rose-700 border border-rose-200"
                }`}
              >
                {replyFeedback.text}
              </span>
            )}
          </div>

          <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 text-xs">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setReviewPage(1);
              }}
              placeholder="Search reviewer, comment, or device..."
              className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs text-gray-800 flex-1 min-w-[180px] focus:outline-none focus:border-[#00A896]"
            />
            <CustomSelect
              size="xs"
              value={ratingFilter}
              onChange={(val) => {
                setRatingFilter(val);
                setReviewPage(1);
              }}
              className="w-32 shrink-0"
              options={[
                { value: "all", label: "All Stars" },
                { value: "5", label: "5 Stars" },
                { value: "4", label: "4 Stars" },
                { value: "3", label: "3 Stars" },
                { value: "2", label: "2 Stars" },
                { value: "1", label: "1 Star" },
              ]}
            />
            <CustomSelect
              size="xs"
              value={versionFilter}
              onChange={(val) => {
                setVersionFilter(val);
                setReviewPage(1);
              }}
              className="w-36 shrink-0"
              options={[
                { value: "all", label: "All Versions" },
                ...versions.map((v) => ({ value: v, label: `v${v}` })),
              ]}
            />
            <CustomSelect
              size="xs"
              align="right"
              value={replyFilter}
              onChange={(val) => {
                setReplyFilter(val as any);
                setReviewPage(1);
              }}
              className="w-36 shrink-0"
              options={[
                { value: "all", label: "All Replies" },
                { value: "unreplied", label: "Unreplied" },
                { value: "replied", label: "Replied" },
              ]}
            />
          </div>
        </div>

        <div className="divide-y divide-gray-100">
          {pagedReviews.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-gray-400">
              {reviews.length === 0
                ? "No Play Store reviews available yet."
                : "No reviews match the selected filters."}
            </div>
          ) : (
            pagedReviews.map((rev) => {
              const isReplyOpen = replyOpenId === rev.reviewId;
              const draft = replyTextMap[rev.reviewId] ?? rev.reply?.text ?? "";
              return (
                <div key={rev.reviewId} className="px-5 py-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-gray-900">{rev.authorName}</span>
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold text-[10px]">
                          {rev.starRating}
                          <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        </span>
                        {rev.appVersionName && (
                          <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600 font-mono text-[10px]">
                            v{rev.appVersionName}
                          </span>
                        )}
                        {(rev.device || rev.osVersion) && (
                          <span className="text-[11px] text-gray-400">
                            {[rev.device, rev.osVersion].filter(Boolean).join(" • ")}
                          </span>
                        )}
                      </div>
                      <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{rev.comment}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-gray-400">
                        {new Date(rev.lastModifiedAt).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyOpenId(isReplyOpen ? null : rev.reviewId);
                          if (!replyTextMap[rev.reviewId] && rev.reply?.text) {
                            setReplyTextMap((prev) => ({ ...prev, [rev.reviewId]: rev.reply!.text }));
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100 text-[#007A74] text-[11px] font-semibold cursor-pointer"
                      >
                        <MessageSquareReply className="w-3.5 h-3.5" />
                        <span>{rev.reply ? "Edit Reply" : "Reply"}</span>
                      </button>
                    </div>
                  </div>

                  {rev.reply && !isReplyOpen && (
                    <div className="rounded-lg bg-teal-50/50 border border-teal-200/70 px-3.5 py-2.5 text-[11px] text-gray-700">
                      <span className="font-bold text-[#007A74] block mb-0.5">Developer Reply</span>
                      <p>{rev.reply.text}</p>
                    </div>
                  )}

                  {isReplyOpen && (
                    <div className="rounded-xl bg-gray-50 border border-gray-200 p-3 space-y-2">
                      <textarea
                        rows={2}
                        maxLength={350}
                        value={draft}
                        onChange={(e) =>
                          setReplyTextMap((prev) => ({ ...prev, [rev.reviewId]: e.target.value }))
                        }
                        placeholder="Write your official reply (max 350 characters)..."
                        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 focus:outline-none focus:border-[#00A896] resize-none"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-gray-400">{draft.length} / 350 chars</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setReplyOpenId(null)}
                            className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-[11px] font-semibold text-gray-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={replyBusyId === rev.reviewId || !draft.trim()}
                            onClick={() => handleSubmitReply(rev.reviewId)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00A896] hover:bg-[#008f80] text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>{replyBusyId === rev.reviewId ? "Sending..." : "Post Reply"}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {totalReviews > 0 && (
          <div className="px-4 py-3 bg-gray-50/70 border-t border-gray-100">
            <AdminPagination
              page={safePage}
              limit={reviewLimit}
              total={totalReviews}
              totalPages={totalPages}
              itemCount={pagedReviews.length}
              onPageChange={setReviewPage}
              onLimitChange={(val) => {
                setReviewLimit(val);
                setReviewPage(1);
              }}
              limitOptions={[10, 20, 50]}
            />
          </div>
        )}
      </div>
    </div>
  );
};
