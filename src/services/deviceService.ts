"use client";

import { getDeviceHeaders } from "@/lib/deviceIdentity";

export type DeviceGateStatus =
  | "NO_PRIMARY_YET"
  | "APPROVED"
  | "UNRECOGNIZED"
  | "PENDING_APPROVAL"
  | "LIMIT_REACHED";

export interface DeviceStatusResponse {
  deviceStatus: DeviceGateStatus;
  isPrimary: boolean;
  approvedCount: number;
  maxDevices: number;
  primaryDeviceName: string | null;
  pendingRequest: { id: string; status: string; createdAt: string } | null;
  lastRequestStatus: string | null;
  currentDevice: {
    deviceId: string | null;
    deviceName: string;
  };
}

export interface TrustedDeviceItem {
  id: string;
  deviceId: string;
  deviceName: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  isPrimary: boolean;
  status: string;
  lastActiveAt: string;
  createdAt: string;
  isCurrentDevice: boolean;
}

export interface DeviceRegistrationRequestItem {
  id: string;
  deviceId: string;
  deviceName: string;
  ipAddress?: string | null;
  status: string;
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
  const res = await fetch(`/api/proxy/devices${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...getHeaders(),
      ...(init?.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.success) {
    throw new Error(json?.message || `Device API Error (${res.status})`);
  }
  return json.data as T;
}

export const deviceService = {
  getStatus: () => request<DeviceStatusResponse>("/status"),
  setPrimary: () => request<{ device: TrustedDeviceItem; message: string }>("/primary", { method: "POST" }),
  requestRegistration: () =>
    request<{ alreadyApproved: boolean; request: DeviceRegistrationRequestItem | null }>(
      "/request-registration",
      { method: "POST" }
    ),
  listDevices: () =>
    request<{
      devices: TrustedDeviceItem[];
      pendingRequests: DeviceRegistrationRequestItem[];
      maxDevices: number;
      isCurrentPrimary: boolean;
    }>(""),
  reviewRequest: (requestId: string, decision: "APPROVED" | "REJECTED") =>
    request<{ requestId: string; decision: string; deviceName: string }>(
      `/requests/${encodeURIComponent(requestId)}/review`,
      {
        method: "PATCH",
        body: JSON.stringify({ decision }),
      }
    ),
  transferPrimary: (deviceRecordId: string) =>
    request<{ device: TrustedDeviceItem }>(`/${encodeURIComponent(deviceRecordId)}/transfer-primary`, {
      method: "PATCH",
    }),
  removeDevice: (deviceRecordId: string) =>
    request<{ removedId: string; deviceName: string }>(`/${encodeURIComponent(deviceRecordId)}`, {
      method: "DELETE",
    }),
};
