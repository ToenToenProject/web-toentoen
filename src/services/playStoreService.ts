"use client";

import { getDeviceHeaders } from "@/lib/deviceIdentity";

export type PlayStoreAppKey = "customer" | "merchant";

export interface PlayStoreDailyPoint {
  date: string;
  dailyInstalls: number;
  dailyUninstalls: number;
  activeDevices: number;
  dailyAvgRating: number | null;
  totalAvgRating: number | null;
}

export interface PlayStoreOverviewResult {
  configured: boolean;
  missingConfig: string[];
  app: PlayStoreAppKey;
  appLabel: string;
  packageName: string | null;
  availableApps: Array<{
    key: PlayStoreAppKey;
    label: string;
    packageName: string | null;
    configured: boolean;
  }>;
  days: number;
  summary: {
    totalInstalls: number;
    activeDevices: number;
    periodInstalls: number;
    periodUninstalls: number;
    netPeriodInstalls: number;
    averageRating: number;
    totalRatings: number;
  };
  starDistribution: Array<{ stars: number; count: number; percentage: number }>;
  series: PlayStoreDailyPoint[];
  lastSyncedAt: string;
}

export interface PlayStoreReviewItem {
  reviewId: string;
  authorName: string;
  starRating: number;
  comment: string;
  appVersionName: string | null;
  appVersionCode: number | null;
  device: string | null;
  osVersion: string | null;
  lastModifiedAt: string;
  reply: {
    text: string;
    lastModifiedAt: string;
  } | null;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  return {
    "Content-Type": "application/json",
    ...(token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}),
    ...getDeviceHeaders(),
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/proxy/play-store${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...getHeaders(),
      ...(init?.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || `Play Store API Error (${res.status})`);
  }
  return json.data as T;
}

export const playStoreService = {
  getOverview: (app: PlayStoreAppKey, days: 7 | 30 | 90 = 30) =>
    request<PlayStoreOverviewResult>(`/overview?app=${encodeURIComponent(app)}&days=${days}`),

  listReviews: (
    app: PlayStoreAppKey,
    params?: { rating?: string; version?: string; q?: string; limit?: number }
  ) => {
    const qs = new URLSearchParams({ app });
    if (params?.rating && params.rating !== "all") qs.set("rating", params.rating);
    if (params?.version && params.version !== "all") qs.set("version", params.version);
    if (params?.q && params.q.trim()) qs.set("q", params.q.trim());
    if (params?.limit) qs.set("limit", String(params.limit));
    return request<{
      configured: boolean;
      missingConfig: string[];
      packageName: string | null;
      items: PlayStoreReviewItem[];
      versions: string[];
    }>(`/reviews?${qs.toString()}`);
  },

  replyToReview: (app: PlayStoreAppKey, reviewId: string, replyText: string) =>
    request<{ reviewId: string; packageName: string; replyText: string; lastEditedAt: string }>(
      `/reviews/${encodeURIComponent(reviewId)}/reply`,
      {
        method: "POST",
        body: JSON.stringify({ app, replyText }),
      }
    ),
};
