# Security

## Current controls (foundation)

| Control                | Implementation                                    |
| ---------------------- | ------------------------------------------------- |
| Secrets in git         | `.gitignore` + CI basic scan                      |
| Env validation         | Zod (`config/env.ts`)                             |
| Security headers       | `next.config.ts`                                  |
| CSP                    | Next config (tighten per Epic)                    |
| `X-Powered-By`         | Disabled                                          |
| RLS                    | Enabled on `infra_meta`; strategy documented      |
| Service role isolation | `admin.ts` server-only; no `NEXT_PUBLIC_`         |
| Auth flow              | Prepared in Supabase config; UI/callback in Epic+ |

## CORS

- Browser app talks to same-origin Next.js and Supabase HTTPS APIs
- No custom public REST CORS surface in foundation
- When Edge Functions / API routes are added: explicit allowlist of app origins only

- `/api/v1` sends no CORS headers: the phone app does not need them, and other sites must not call it
- `/api/v1` accepts only a Bearer token, never cookies, so it needs no CSRF protection

## Auth flow (planned)

1. Supabase Auth (email magic link / password)
2. Next.js route `/auth/callback` exchanges code (SSR cookies via `@supabase/ssr`)
3. Middleware refreshes session on protected `(game)` routes
4. RLS enforces row access; Server Actions re-check session

Not implemented in this bootstrap (no game UI).

## Rate limiting (plan)

See `docs/INFRASTRUCTURE.md`.

`/api/v1` (phone app) has limits in `apps/web/src/lib/api/rate-limit.ts`: per address, per account
for sign-in, and per player for reads and writes. They live in the memory of the single web process,
so a restart clears them and a second process would need a shared store.

The client address is the **last** entry of `X-Forwarded-For`, written by our own proxy. A caller can
set the earlier entries and `X-Real-IP` freely, so they must not be trusted.

## Checklist before production traffic

- [ ] Branch protection on `main`
- [ ] Supabase production project + migrations applied
- [ ] Server envs set on Contabo (no service role in public)
- [ ] Auth site URL + redirects match domain
- [ ] CSP reviewed after adding third-party scripts
- [ ] Dependabot / secret scanning enabled on GitHub
