export const API_URL = 'https://invoiceflow-2-bocs.onrender.com';

import { getToken, notifyUnauthorized } from './session';

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(API_URL + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data: any = await res.json().catch(() => ({}));
  if (res.status === 401 && token) notifyUnauthorized(); // expired token: back to login
  if (!res.ok) {
    const msg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(msg || `Request failed (${res.status})`);
  }
  return data as T;
}

const HUNDRED = BigInt(100);

// "3225000" -> "₦32,250.00"
export function naira(kobo: string) {
  const n = BigInt(kobo);
  const whole = (n / HUNDRED).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `₦${whole}.${(n % HUNDRED).toString().padStart(2, '0')}`;
}

// "3225000" -> "32250.00" (for the amount box)
export function koboToPlain(kobo: string) {
  const n = BigInt(kobo);
  return `${n / HUNDRED}.${(n % HUNDRED).toString().padStart(2, '0')}`;
}

// "32250.00" -> "3225000", or null if invalid
export function nairaToKobo(input: string) {
  const t = input.replace(/,/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const [whole, frac = ''] = t.split('.');
  const kobo = (whole + frac.padEnd(2, '0')).replace(/^0+(?=\d)/, '');
  return kobo === '0' ? null : kobo;
}

export function statusColor(status: string) {
  switch (status) {
    case 'PAID': return '#15803d';
    case 'ISSUED': return '#1d4ed8';
    case 'PARTIALLY_PAID': return '#b45309';
    case 'CANCELLED': return '#b91c1c';
    default: return '#6b7280';
  }
}