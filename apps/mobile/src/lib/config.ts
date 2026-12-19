import { Platform } from 'react-native';

export const SITE_URL = 'https://www.lastfootball.pl';

/** The browser preview uses its own address, so a local proxy can stand in for the server. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'web' ? '' : SITE_URL);
