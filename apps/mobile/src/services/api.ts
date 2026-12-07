import * as SecureStore from 'expo-secure-store';
import { createApiClient } from '@prime-physio/api-client';

const configuredBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
const baseUrl = configuredBaseUrl
  ? `${configuredBaseUrl.replace(/\\/+$/, '')}/`
  : undefined;

export const api = baseUrl
  ? createApiClient({
      baseUrl,
      getAccessToken: () => SecureStore.getItemAsync('prime.access-token'),
    })
  : null;

export function requireApi() {
  if (!api) {
    throw new Error(
      'Missing EXPO_PUBLIC_API_BASE_URL. Set it in apps/mobile/.env.local to your backend URL ending in /api/v1/.',
    );
  }
  return api;
}

export async function saveAccessToken(token: string) {
  await SecureStore.setItemAsync('prime.access-token', token);
}

export async function clearAccessToken() {
  await SecureStore.deleteItemAsync('prime.access-token');
}
