import * as SecureStore from 'expo-secure-store';

import type { SessionStore } from './api';
import type { Session } from './types';

const KEY = 'lf.session';
/** Keychain on iOS, Keystore on Android. Not copied to another device. */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const sessionStore: SessionStore = {
  async load() {
    const text = await SecureStore.getItemAsync(KEY, OPTIONS);
    if (!text) return null;
    const value = JSON.parse(text) as Partial<Session>;
    return value.accessToken && value.refreshToken && value.expiresAt ? (value as Session) : null;
  },
  async save(session) {
    if (session) await SecureStore.setItemAsync(KEY, JSON.stringify(session), OPTIONS);
    else await SecureStore.deleteItemAsync(KEY, OPTIONS);
  },
};
