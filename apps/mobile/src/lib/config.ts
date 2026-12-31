import { Platform } from 'react-native';

export const SITE_URL = 'http://localhost:4010';

/** The browser preview uses its own address, so a local proxy can stand in for the server. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'web' ? '' : SITE_URL);
