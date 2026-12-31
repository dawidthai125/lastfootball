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
- Report and hide in `/api/v1` name a match of the caller, never a club id; `hidden_clubs` is readable only by the server

## Auth flow (planned)

1. Supabase Auth (email magic link / password)
2. Next.js route `/auth/callback` exchanges code (SSR cookies via `@supabase/ssr`)
3. Middleware refreshes session on protected `(game)` routes
4. RLS enforces row access; Server Actions re-check session

Not implemented in this bootstrap (no game UI).

### Apple and Google

- Our server runs the code flow itself (`apps/web/src/lib/auth/social`), and Supabase Auth only opens the session
- The provider's own id decides which account opens (`manager_identities`, server only)
- An equal e-mail joins an account only when both sides proved the address; otherwise the password is asked for once
- State, nonce and verifier travel in an encrypted cookie; the phone app gets a one-time code bound to its own verifier
- Account deletion takes the password or a fresh confirmation by a linked provider, and the Apple access is withdrawn

## Rate limiting (plan)

See `docs/INFRASTRUCTURE.md`.

`/api/v1` (phone app) has limits in `apps/web/src/lib/api/rate-limit.ts`: per address, per account
for sign-in, and per player for reads and writes. They live in the memory of the single web process,
so a restart clears them and a second process would need a shared store.

Sign-in on the site and in the phone app shares one count in the database
(`apps/web/src/lib/auth/login-throttle.ts`, `login_attempt_log`): per address and account, per account,
and per address. A right password clears the count of the account. The table holds hashes for about a
day and only the server reaches it, through two functions. When it does not answer, the error is logged
and the limits above count in memory.

The client address is the **last** entry of `X-Forwarded-For`, written by our own proxy. A caller can
set the earlier entries and `X-Real-IP` freely, so they must not be trusted.

## Store purchases

- The phone's word is never enough: the server asks Apple or Google about every purchase
- One store transaction belongs to one account (unique row, decided in one database call)
- Refund messages must carry a valid Apple signature or a Google token of our own Pub/Sub account, and even then only tell the server to ask the store again
- Sandbox purchases are accepted because App Review uses them; only testers added by the owner can make them
- `store_purchases` is closed to players. After account deletion the row stays without the player

## Checklist before production traffic

- [ ] Branch protection on `main`
- [ ] Supabase production project + migrations applied
- [ ] Server envs set on Contabo (no service role in public)
- [ ] Auth site URL + redirects match domain
- [ ] CSP reviewed after adding third-party scripts
- [ ] Dependabot / secret scanning enabled on GitHub
