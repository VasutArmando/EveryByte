import axios from "axios";

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export const AUTH_TOKEN_KEY = "auth_token";
export const AUTH_USER_KEY = "auth_user";

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Resolves media URLs returned by the backend.
 * - Full URLs (`http://...`, `https://...`) are returned as-is.
 * - Backend uploaded media (`/media/...`) are prefixed with `API_BASE_URL`.
 * - Other frontend-relative paths (e.g. `/images/...`) are returned as-is.
 */
export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/media/")) return `${API_BASE_URL}${url}`;
  return url;
}

interface ValidationErrorItem {
  loc?: Array<string | number>;
  msg?: string;
}

/**
 * Extracts a human-readable error message from an Axios/FastAPI error.
 */
export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const detail = (err.response?.data as { detail?: unknown } | undefined)
      ?.detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as ValidationErrorItem;
      if (first?.msg) {
        const field = first.loc?.[first.loc.length - 1];
        return field ? `${String(field)}: ${first.msg}` : first.msg;
      }
    }
    if (!err.response) {
      return "Nu s-a putut conecta la serverul backend. Verifică dacă API-ul rulează.";
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
