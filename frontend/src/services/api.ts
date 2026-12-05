/**
 * ABYSS-SCAN (SIH26064) — Backend REST API Client
 */

export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: 'Administrator' | 'Hardware Design Engineer' | 'Survey Operator' | 'Geophysical Analyst' | 'Viewer';
}

export function getStoredToken(): string | null {
  return localStorage.getItem('abyss_token');
}

export function setStoredAuth(token: string | null, user: AuthUser | null) {
  if (token && user) {
    localStorage.setItem('abyss_token', token);
    localStorage.setItem('abyss_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('abyss_token');
    localStorage.removeItem('abyss_user');
  }
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem('abyss_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      msg = data.detail || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}
