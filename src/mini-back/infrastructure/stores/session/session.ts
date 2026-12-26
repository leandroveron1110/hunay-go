
export interface LogisticsOrigin {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  businessId: string | null;
}

export interface LogisticsOriginAccount {
  id: string;
  username: string;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  logisticsOriginId: string;
  logisticsOrigin: LogisticsOrigin;
}

export interface LoginLogisticsOriginResponse {
  account: LogisticsOriginAccount;
  accessToken: string;
}

const SESSION_KEY = "hunay_go_session";
const SESSION_MIGRATION_KEY = "hunay_session_migrated";

export function saveSession(session: LoginLogisticsOriginResponse): void {
  if (typeof window === "undefined") return;

  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  localStorage.setItem(SESSION_MIGRATION_KEY, "true");
}

export function getSession(): LoginLogisticsOriginResponse | null {
  if (typeof window === "undefined") return null;

  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as LoginLogisticsOriginResponse;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function clearSession(): void {
  if (typeof window === "undefined") return;

  localStorage.removeItem(SESSION_KEY);
}
