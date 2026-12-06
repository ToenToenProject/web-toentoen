export type CaseType = "CHAT" | "TICKET" | "REPORT" | "SUPPORT_TICKET";

export interface CaseAssignmentInfo {
  status: string;
  owner_user_id: string | null;
  owner_name: string | null;
  owner_role: string | null;
  previous_owner_id: string | null;
  previous_owner_name: string | null;
  taken_over_by_id: string | null;
  taken_over_by_name: string | null;
  taken_over_by_role: string | null;
  taken_over_at: string | null;
  claimed_at: string | null;
}

export interface PendingTransferInfo {
  id: string;
  from_user_id: string;
  from_user_name: string;
  to_user_id: string;
  to_user_name: string;
  reason: string;
  status: string;
  expires_at: string;
}

function getHeaders(): Record<string, string> {
  if (typeof window === "undefined") return { "Content-Type": "application/json" };
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function apiPost(url: string, body: Record<string, any> = {}) {
  const res = await fetch(url, {
    method: "POST",
    credentials: "include",
    headers: getHeaders(),
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(json.message || "Terjadi kesalahan saat memproses penugasan.");
  }
  return json.data;
}

export const assignmentService = {
  claim: (caseType: CaseType, caseId: string) =>
    apiPost("/api/v1/assignments/claim", { caseType, caseId }),

  requestTransfer: (caseType: CaseType, caseId: string, toUserId: string, reason: string) =>
    apiPost("/api/v1/assignments/transfer", { caseType, caseId, toUserId, reason }),

  cancelTransfer: (transferId: string) =>
    apiPost(`/api/v1/assignments/transfers/${encodeURIComponent(transferId)}/cancel`),

  approveTransfer: (transferId: string, note?: string) =>
    apiPost(`/api/v1/assignments/transfers/${encodeURIComponent(transferId)}/approve`, { note }),

  declineTransfer: (transferId: string, note?: string) =>
    apiPost(`/api/v1/assignments/transfers/${encodeURIComponent(transferId)}/decline`, { note }),

  takeOver: (caseType: CaseType, caseId: string) =>
    apiPost("/api/v1/assignments/take-over", { caseType, caseId }),

  forceReassign: (caseType: CaseType, caseId: string, toUserId: string, reason?: string) =>
    apiPost("/api/v1/assignments/force-reassign", { caseType, caseId, toUserId, reason }),

  listStaff: async () => {
    const res = await fetch("/api/v1/users/staff?role=ALL", {
      credentials: "include",
      headers: getHeaders(),
    });
    const json = await res.json().catch(() => ({}));
    return Array.isArray(json.data) ? json.data : [];
  },
};
