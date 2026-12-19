import type { SessionStore } from './api';

/** The browser is only a preview for developers: the session lives until the page reloads. */
export const sessionStore: SessionStore = {
  load: () => Promise.resolve(null),
  save: () => Promise.resolve(),
};
