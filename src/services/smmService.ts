const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "/api/proxy";

const getAuthHeaders = (isMultipart = false): Record<string, string> => {
  const headers: Record<string, string> = {};
  if (!isMultipart) {
    headers["Content-Type"] = "application/json";
  }
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token") || "";
    if (token.startsWith("ey")) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }
  return headers;
};

export interface SmmChannelItem {
  id: string;
  channel: string;
  handle: string;
  status: string;
  avatar?: string;
}

export interface SmmPostItem {
  id: string;
  channel: string;
  image: string;
  accountName: string;
  caption: string;
  likes: number;
  comments: number;
  views: number;
  reposts: number;
  bookmarks: number;
  url?: string;
  publishedAt?: string;
}

export interface SmmConversationItem {
  id: string;
  name: string;
  handle?: string;
  avatar: string;
  channel: string;
  lastMessage: string;
  time: string;
  updatedAt?: string;
  unreadCount: number;
}

export interface SmmChatMessageItem {
  id: string;
  sender: string;
  text: string;
  time: string;
  createdAt?: string;
  isRead?: boolean;
}

export const smmService = {
  getOverview: async (date?: string, view: "weekly" | "monthly" = "weekly") => {
    const params = new URLSearchParams({ view });
    if (date) params.set("date", date);
    const res = await fetch(`${BASE_URL}/smm/overview?${params.toString()}`, {
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat overview SMM");
    return json.data;
  },

  getCalendar: async (date?: string, view: "weekly" | "monthly" = "weekly") => {
    const params = new URLSearchParams({ view });
    if (date) params.set("date", date);
    const res = await fetch(`${BASE_URL}/smm/calendar?${params.toString()}`, {
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat kalender SMM");
    return json.data;
  },

  exportReportCsv: async () => {
    const res = await fetch(`${BASE_URL}/smm/export-report`, {
      headers: getAuthHeaders(),
      credentials: "include",
    });
    if (!res.ok) throw new Error("Gagal mengunduh laporan CSV");
    return res.blob();
  },

  getChannels: async (): Promise<SmmChannelItem[]> => {
    const res = await fetch(`${BASE_URL}/smm/channels`, {
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat kanal terhubung");
    return (json.data || []).filter(
      (c: SmmChannelItem) => !["whatsapp", "linkedin"].includes((c.channel || "").toLowerCase())
    );
  },

  toggleChannel: async (channel: string, status?: string) => {
    const res = await fetch(`${BASE_URL}/smm/channels/${encodeURIComponent(channel)}/status`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(status ? { status } : {}),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal memperbarui status kanal");
    return json.data;
  },

  getOAuthUrl: async (provider: "meta" | "tiktok"): Promise<string> => {
    const res = await fetch(`${BASE_URL}/smm/oauth/${provider}`, {
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal mendapatkan URL OAuth");
    return json.data?.url || json.data?.authUrl || json.data;
  },

  createPost: async (payload: {
    channels: string[];
    caption: string;
    title?: string;
    scheduledAt?: string;
    status: "DRAFT" | "SCHEDULED" | "PUBLISHED";
    mediaFiles?: File[];
  }) => {
    const formData = new FormData();
    formData.append("channels", JSON.stringify(payload.channels));
    formData.append("caption", payload.caption);
    if (payload.title) formData.append("title", payload.title);
    if (payload.scheduledAt) formData.append("scheduledAt", payload.scheduledAt);
    formData.append("status", payload.status);
    (payload.mediaFiles || []).forEach((f) => formData.append("attachments", f));

    const res = await fetch(`${BASE_URL}/smm/posts`, {
      method: "POST",
      headers: getAuthHeaders(true),
      credentials: "include",
      body: formData,
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal membuat postingan");
    return json.data;
  },

  getAnalyticsPosts: async (channel = "All", sortBy = "Like"): Promise<SmmPostItem[]> => {
    const params = new URLSearchParams({ channel, sortBy });
    const res = await fetch(`${BASE_URL}/smm/analytics/posts?${params.toString()}`, {
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat analitik postingan");
    return json.data || [];
  },

  syncAnalytics: async () => {
    const res = await fetch(`${BASE_URL}/smm/analytics/sync`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal sinkronisasi analitik");
    return json.data;
  },

  repostPost: async (postId: string) => {
    const res = await fetch(`${BASE_URL}/smm/analytics/posts/${encodeURIComponent(postId)}/repost`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal melakukan repost");
    return json.data;
  },

  getConversations: async (channel = "All", search = ""): Promise<SmmConversationItem[]> => {
    const params = new URLSearchParams({ channel, search });
    const res = await fetch(`${BASE_URL}/smm/chat/conversations?${params.toString()}`, {
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat daftar chat");
    return json.data || [];
  },

  syncConversations: async () => {
    const res = await fetch(`${BASE_URL}/smm/chat/sync`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal sinkronisasi DM Meta");
    return json.data;
  },

  getConversationMessages: async (convId: string): Promise<SmmChatMessageItem[]> => {
    const res = await fetch(`${BASE_URL}/smm/chat/conversations/${encodeURIComponent(convId)}/messages`, {
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat pesan");
    return json.data || [];
  },

  sendConversationMessage: async (
    convId: string,
    text: string,
    attachments?: File[]
  ): Promise<SmmChatMessageItem> => {
    const hasFiles = Boolean(attachments && attachments.length > 0);
    let body: BodyInit;
    let headers: HeadersInit;

    if (hasFiles && attachments) {
      const formData = new FormData();
      formData.append("text", text);
      attachments.forEach((file) => formData.append("attachments", file));
      body = formData;
      headers = getAuthHeaders(true);
    } else {
      body = JSON.stringify({ text });
      headers = getAuthHeaders();
    }

    const res = await fetch(`${BASE_URL}/smm/chat/conversations/${encodeURIComponent(convId)}/messages`, {
      method: "POST",
      headers,
      credentials: "include",
      body,
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal mengirim pesan");
    return json.data;
  },

  getUserProfile: async () => {
    const res = await fetch(`${BASE_URL}/users/profile`, {
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat profil");
    return json.data;
  },

  getLoginHistory: async () => {
    const res = await fetch(`${BASE_URL}/users/login-history`, {
      headers: getAuthHeaders(),
      credentials: "include",
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal memuat riwayat login");
    return json.data || [];
  },

  requestPasswordChange: async (reason: string) => {
    const res = await fetch(`${BASE_URL}/users/request-password-change`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({ reason }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || "Gagal mengajukan perubahan password");
    return json.data;
  },
};
