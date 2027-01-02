import { env } from '@/config/env';

/**
 * Address for a redirect made in a route handler. Behind the proxy the request itself carries the
 * inner address of the container (https://0.0.0.0:3000), which no visitor can open.
 */
export function siteUrl(path: string, request: Request): URL {
  return new URL(path, env.appUrl ?? new URL(request.url).origin);
}
