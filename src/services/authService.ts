import {
  LOGIN_ENDPOINT,
  ME_ENDPOINT,
  LOGOUT_ENDPOINT,
  LoginPayload,
  LoginResponse,
  UserData,
  ApiErrorResponse,
} from "@/constants/api/admin/login";
import { getDeviceHeaders } from "@/lib/deviceIdentity";

/**
 * Authenticates user credentials via HTTP-only cookie session.
 */
export const loginUser = async (payload: LoginPayload): Promise<LoginResponse> => {
  const targetUrl = typeof window !== 'undefined' ? '/api/v1/auth/login' : LOGIN_ENDPOINT;
  const response = await fetch(targetUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getDeviceHeaders(),
    },
    credentials: "include",
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    const errorData = data as ApiErrorResponse;
    throw new Error(errorData.message || "Email atau kata sandi yang Anda masukkan salah.");
  }

  return data as LoginResponse;
};

/**
 * Verifies active session against /api/v1/auth/me using HTTP-only cookies.
 */
export const checkSession = async (): Promise<UserData | null> => {
  try {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(token && token.startsWith('ey') ? { Authorization: `Bearer ${token}` } : {}),
      ...getDeviceHeaders(),
    };

    const response = await fetch(ME_ENDPOINT, {
      method: "GET",
      headers,
      credentials: "include",
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('user');
          localStorage.removeItem('token');
          document.cookie = 'auth_token=; path=/; max-age=0;';
          document.cookie = 'token=; path=/; max-age=0;';
          document.cookie = 'toentoen_session=; path=/; max-age=0;';
        }
        return null;
      }
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('user');
        if (cached) return JSON.parse(cached);
      }
      return null;
    }
    const json = await response.json();
    return json.data?.user || null;
  } catch {
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('user');
      if (cached) return JSON.parse(cached);
    }
    return null;
  }
};

/**
 * Terminates user session and clears authentication cookies.
 */
let isLoggingOut = false;

function showSigningOutOverlay(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById("toentoen-signing-out-overlay")) return;

  const overlay = document.createElement("div");
  overlay.id = "toentoen-signing-out-overlay";
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(255,255,255,0.92);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);transition:opacity 120ms ease;";

  overlay.innerHTML = `
    <div style="width:28px;height:28px;border-radius:9999px;border:2.5px solid #ccfbf1;border-top-color:#00A896;animation:toentoenSpin 0.7s linear infinite;"></div>
    <span style="font-size:13px;font-weight:600;color:#0f172a;letter-spacing:-0.01em;">Signing out...</span>
    <style>@keyframes toentoenSpin{to{transform:rotate(360deg)}}</style>
  `;
  document.body.appendChild(overlay);
}

export const logoutUser = async (): Promise<void> => {
  if (isLoggingOut) return;
  isLoggingOut = true;

  showSigningOutOverlay();

  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 1500) : null;

  try {
    await fetch(LOGOUT_ENDPOINT, {
      method: "POST",
      credentials: "include",
      keepalive: true,
      signal: controller?.signal,
      headers: {
        ...(token && token.startsWith("ey") ? { Authorization: `Bearer ${token}` } : {}),
        ...getDeviceHeaders(),
      },
    });
  } catch {
    // Suppress network / timeout errors during logout so redirect always completes promptly
  } finally {
    if (timer) clearTimeout(timer);
    if (typeof window !== "undefined") {
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      document.cookie = "auth_token=; path=/; max-age=0;";
      document.cookie = "token=; path=/; max-age=0;";
      document.cookie = "toentoen_session=; path=/; max-age=0;";
      window.location.replace("/login");
    }
  }
};
