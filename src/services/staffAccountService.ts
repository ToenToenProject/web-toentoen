"use client";

import { getDeviceHeaders } from "@/lib/deviceIdentity";

export type ManageableStaffRole =
  | "ADMIN"
  | "ADMIN_SPV"
  | "SALES"
  | "SALES_SPV"
  | "CONTENT_CREATOR";

export interface StaffAccountItem {
  id: string;
  workerId: string;
  email: string | null;
  name: string;
  role: string;
  jobTitle: string | null;
  roleLabel: string;
  referralCode: string | null;
  isActive: boolean;
  createdAt: string;
  profile?: {
    phone?: string | null;
    ktpUrl?: string | null;
    passwordChangeCount?: number;
  } | null;
}

export interface CreateStaffAccountPayload {
  name: string;
  email: string;
  password: string;
  role: ManageableStaffRole;
  phone?: string;
}

export interface CreatedStaffAccountResult {
  id: string;
  workerId: string;
  email: string | null;
  name: string;
  role: string;
  jobTitle: string | null;
  roleLabel: string;
  referralCode: string | null;
  createdAt: string;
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
  const res = await fetch(`/api/proxy/users${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...getHeaders(),
      ...(init?.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || `Staff Accounts API Error (${res.status})`);
  }
  return json.data as T;
}

export async function listStaffAccounts(role?: string): Promise<StaffAccountItem[]> {
  const query = role && role !== "ALL" ? `?role=${encodeURIComponent(role)}` : "";
  return request<StaffAccountItem[]>(query);
}

export async function createStaffAccount(
  payload: CreateStaffAccountPayload
): Promise<CreatedStaffAccountResult> {
  return request<CreatedStaffAccountResult>("/provision", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function toggleStaffAccountStatus(
  userId: string,
  isActive: boolean
): Promise<StaffAccountItem> {
  return request<StaffAccountItem>(`/${encodeURIComponent(userId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
}

export async function resetStaffAccountPassword(
  userId: string,
  newPassword: string
): Promise<void> {
  await request<unknown>(`/${encodeURIComponent(userId)}/reset-password`, {
    method: "POST",
    body: JSON.stringify({ newPassword }),
  });
}
