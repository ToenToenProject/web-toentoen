"use client";

import { getDeviceHeaders } from "@/lib/deviceIdentity";

export interface OrgChartNodeData {
  id: string;
  type: "employee" | "division";
  workerId?: string;
  name: string;
  email?: string | null;
  role: string;
  roleLabel: string;
  jobTitle: string;
  division: string;
  avatarUrl?: string | null;
  bio?: string | null;
  linkedinUrl?: string | null;
  quoteHighlight?: string | null;
  quoteRest?: string | null;
  children: OrgChartNodeData[];
  directReportCount: number;
  totalSubtreeCount: number;
}

export interface OrgChartResponse {
  totalEmployees: number;
  divisions: string[];
  root: OrgChartNodeData;
}

function getHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  return {
    "Content-Type": "application/json",
    ...(token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}),
    ...getDeviceHeaders(),
  };
}

export async function fetchOrgChart(): Promise<OrgChartResponse> {
  const res = await fetch("/api/proxy/users/org-chart", {
    credentials: "include",
    headers: getHeaders(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || `Failed to fetch organization chart (${res.status})`);
  }
  return json.data as OrgChartResponse;
}
