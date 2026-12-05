/**
 * ABYSS-SCAN (SIH26064) — Backend REST API Client & Shared Hardware Configuration Types
 */

export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: 'Administrator' | 'Hardware Design Engineer' | 'Survey Operator' | 'Geophysical Analyst' | 'Viewer';
}

export interface SharedHardwareConfig {
  tx_frequency_hz: number;
  tx_current_a: number;
  tx_turns: number;
  tx_radius_m: number;
  rx_turns: number;
  rx_radius_m: number;
  rx_gain_total: number;
  sensor_altitude_m: number;
  operating_depth_m: number;
  pressure_sensor_type: string;
  battery_capacity_wh: number;
  updated_by?: string;
}

export const DEFAULT_HW_CONFIG: SharedHardwareConfig = {
  tx_frequency_hz: 500,
  tx_current_a: 1.8,
  tx_turns: 120,
  tx_radius_m: 0.074,
  rx_turns: 280,
  rx_radius_m: 0.05,
  rx_gain_total: 1000,
  sensor_altitude_m: 1.2,
  operating_depth_m: 250,
  pressure_sensor_type: 'Keller 7LD-100bar',
  battery_capacity_wh: 76.8,
};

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
  const text = await res.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    // Non-JSON response (e.g. accidental HTML fallback)
    if (!res.ok) throw new Error(`HTTP ${res.status} (${res.statusText})`);
    throw new Error('Unexpected non-JSON response from API endpoint');
  }
  if (!res.ok) {
    throw new Error(parsed?.detail || `HTTP ${res.status}`);
  }
  return parsed as T;
}

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}
