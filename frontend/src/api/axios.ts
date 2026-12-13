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
  type?: string;
}

const EXACT_ERROR_RO: Record<string, string> = {
  "Incorrect email or password": "Email sau parolă incorectă.",
  "An account with this email already exists":
    "Există deja un cont cu acest email.",
  "Not authenticated": "Trebuie să fii autentificat pentru această acțiune.",
  "Invalid or expired token":
    "Sesiunea a expirat. Te rog autentifică-te din nou.",
  "Admin privileges required": "Această acțiune necesită rol de administrator.",
  "Dog not found": "Câinele nu a fost găsit.",
  "Event not found": "Evenimentul nu a fost găsit.",
  "Request not found": "Cererea de adopție nu a fost găsită.",
  "A dog with this identification number already exists":
    "Există deja un câine cu acest număr de identificare.",
  "This dog has adoption history and can't be deleted. Mark it as adopted instead.":
    "Acest câine are istoric de adopții și nu poate fi șters. Marchează-l ca adoptat.",
  "The assistant isn't set up on this server":
    "Asistentul AI nu este configurat pe server momentan.",
  "You've used today's questions":
    "Ai folosit toate întrebările disponibile astăzi.",
  "The assistant is very busy right now":
    "Asistentul AI a atins limita site-ului momentan. Încearcă mai târziu.",
  "The assistant is very busy today":
    "Asistentul AI a atins limita zilnică a site-ului. Încearcă mâine.",
  "The assistant is unavailable right now, please try again soon":
    "Asistentul AI este indisponibil momentan. Încearcă din nou în curând.",
};

const FIELD_LABELS_RO: Record<string, string> = {
  email: "Email",
  password: "Parolă",
  full_name: "Nume complet",
  phone: "Telefon",
  name: "Nume",
  breed: "Rasă",
  box_number: "Nr. boxă",
  identification_number: "Nr. identificare",
  approx_birth_date: "Data nașterii aprox.",
  intake_date: "Data capturării",
  scheduled_at: "Data și ora vizitei",
  title: "Titlu",
  starts_at: "Data și ora",
  consent: "Acordul GDPR",
};

function translateBackendDetail(detail: string): string {
  const exact = EXACT_ERROR_RO[detail];
  if (exact) return exact;
  const lower = detail.toLowerCase();
  if (lower.includes("already") && lower.includes("request")) {
    return "Ai deja o cerere activă pentru acest câine.";
  }
  if (lower.includes("can't receive new requests")) {
    return "Acest câine nu mai este disponibil pentru cereri noi de adopție.";
  }
  if (lower.includes("upcoming visit")) {
    return "Există deja o vizită programată pentru această cerere.";
  }
  if (lower.includes("in the past")) {
    return "Data și ora vizitei trebuie să fie în viitor.";
  }
  if (lower.includes("too far") || lower.includes("60 days")) {
    return "Vizita poate fi programată cu cel mult 60 de zile în avans.";
  }
  if (lower.includes("rejected")) {
    return "Nu poți programa o vizită pentru o cerere respinsă.";
  }
  if (lower.includes("already reviewed") || lower.includes("not pending")) {
    return "Această cerere a fost deja analizată.";
  }
  if (lower.includes("already completed") || lower.includes("cancelled")) {
    return "Această vizită este deja finalizată sau anulată.";
  }
  return detail;
}

function translateValidationItem(item: ValidationErrorItem): string {
  const rawField = item.loc?.[item.loc.length - 1];
  const fieldName = rawField
    ? FIELD_LABELS_RO[String(rawField)] || String(rawField)
    : null;
  const msg = (item.msg || "").toLowerCase();

  if (msg.includes("valid email")) {
    return "Te rog introdu o adresă de email validă (ex: nume@exemplu.ro).";
  }
  if (msg.includes("at least") && msg.includes("character")) {
    const match = msg.match(/at least (\d+)/);
    const min = match?.[1];
    return fieldName
      ? `${fieldName}: trebuie să conțină cel puțin ${min ?? ""} caractere.`
      : `Câmpul trebuie să conțină cel puțin ${min ?? ""} caractere.`;
  }
  if (msg.includes("field required") || msg.includes("missing")) {
    return fieldName
      ? `Câmpul „${fieldName}” este obligatoriu.`
      : "Te rog completează toate câmpurile obligatorii.";
  }
  if (msg.includes("yyyy-mm")) {
    return "Data nașterii aprox. trebuie să fie în formatul AAAA-LL (ex: 2024-05).";
  }
  if (msg.includes("in the future")) {
    return fieldName
      ? `${fieldName} nu poate fi în viitor.`
      : "Data introdusă nu poate fi în viitor.";
  }
  return fieldName
    ? `${fieldName}: valoare invalidă.`
    : "Datele introduse nu sunt valide. Verifică formularul.";
}

/**
 * Extracts a human-readable Romanian error message from an Axios/FastAPI error.
 */
export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const detail = (err.response?.data as { detail?: unknown } | undefined)
      ?.detail;
    if (typeof detail === "string" && detail.trim()) {
      return translateBackendDetail(detail.trim());
    }
    if (Array.isArray(detail) && detail.length > 0) {
      return translateValidationItem(detail[0] as ValidationErrorItem);
    }
    if (!err.response) {
      return "Nu s-a putut conecta la serverul backend. Verifică dacă API-ul rulează.";
    }
  }
  if (err instanceof Error && err.message) {
    return translateBackendDetail(err.message);
  }
  return fallback;
}
