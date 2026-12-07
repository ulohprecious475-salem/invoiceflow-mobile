import * as SecureStore from 'expo-secure-store';

const KEY = 'token';
let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const getToken = () => token;

export async function loadToken() {
  token = await SecureStore.getItemAsync(KEY);
  return token;
}

export async function saveToken(t: string) {
  token = t;
  await SecureStore.setItemAsync(KEY, t);
}

export async function clearToken() {
  token = null;
  await SecureStore.deleteItemAsync(KEY);
}

export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

export function notifyUnauthorized() {
  onUnauthorized?.();
}