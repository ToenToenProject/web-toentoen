"use client";

import { getDeviceHeaders } from "@/lib/deviceIdentity";

export type ManageableStaffRole =
  | "ADMIN"
  | "ADMIN_SPV"
  | "SALES"
  | "SALES_SPV"
  | "MARKETING"
  | "MARKETING_SPV"
  | "CONTENT_CREATOR";

export interface SupervisorSummary {
  id: string;
  workerId: string;
  name: string;
  email?: string | null;
  role: string;
  jobTitle?: string | null;
  division?: "ADMIN" | "SALES" | "MARKETING" | null;
  roleLabel?: string;
}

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
  supervisorId?: string | null;
  supervisor?: SupervisorSummary | null;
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
  supervisorId?: string | null;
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
  supervisorId?: string | null;
  supervisor?: SupervisorSummary | null;
  createdAt: string;
}

export interface StaffManagementRequestItem {
  id: string;
  type: "REASSIGN_SUPERVISOR" | "DELETE_ACCOUNT";
  status: "PENDING" | "APPROVED" | "REJECTED";
  reason?: string | null;
  reviewNotes?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
  targetUser: {
    id: string;
    workerId: string;
    name: string;
    email?: string | null;
    role: string;
    jobTitle?: string | null;
    deletedAt?: string | null;
  };
  requestedBy: {
    id: string;
    workerId: string;
    name: string;
    role: string;
    jobTitle?: string | null;
  };
  fromSupervisor?: { id: string; workerId: string; name: string } | null;
  toSupervisor?: { id: string; workerId: string; name: string } | null;
  reviewedBy?: { id: string; workerId: string; name: string } | null;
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

export async function listStaffAccounts(
  role?: string,
  options?: { managed?: boolean }
): Promise<StaffAccountItem[]> {
  const params = new URLSearchParams();
  if (role && role !== "ALL") params.set("role", role);
  if (options?.managed) params.set("managed", "true");
  const qs = params.toString();
  return request<StaffAccountItem[]>(qs ? `?${qs}` : "");
}

export async function listSupervisors(forRole?: string): Promise<SupervisorSummary[]> {
  const qs = forRole ? `?forRole=${encodeURIComponent(forRole)}` : "";
  return request<SupervisorSummary[]>(`/supervisors${qs}`);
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

export async function reassignStaffSupervisor(
  userId: string,
  payload: { toSupervisorId: string; reason?: string }
): Promise<{ mode: "DIRECT" | "PENDING_APPROVAL"; user?: any; request?: any }> {
  return request(`/${encodeURIComponent(userId)}/supervisor`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteStaffAccount(
  userId: string,
  payload: { confirmation: string; reason?: string }
): Promise<{ mode: "DIRECT" | "PENDING_APPROVAL"; deletedUserId?: string; request?: any }> {
  return request(`/${encodeURIComponent(userId)}`, {
    method: "DELETE",
    body: JSON.stringify(payload),
  });
}

export async function listStaffManagementRequests(): Promise<StaffManagementRequestItem[]> {
  return request<StaffManagementRequestItem[]>("/management-requests");
}

export async function reviewStaffManagementRequest(
  requestId: string,
  payload: { decision: "APPROVED" | "REJECTED"; reviewNotes?: string }
): Promise<StaffManagementRequestItem> {
  return request<StaffManagementRequestItem>(
    `/management-requests/${encodeURIComponent(requestId)}/review`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}
