# Infrastructure

## Overview

```
GitHub (main)
    │
    ├─ GitHub Actions CI (PRs) → format, typecheck, lint, test, build, secret scan
    │
    └─ deploy-contabo.yml (push to main)
           │  SSH
           ▼
      Contabo VPS (Germany)
           ├─ Caddy (HTTPS)
           ├─ lf-web  → www.lastfootball.pl
           └─ self-hosted Supabase → api.lastfootball.pl
                  (Auth, Postgres+RLS, pg_cron, Realtime)
DNS: Cloudflare · E-mail: Resend
```

## Components

| Layer          | Tool                        | Config                                 |
| -------------- | --------------------------- | -------------------------------------- |
| App            | Next.js 15 (`apps/web`)     | `next.config.ts` (standalone output)   |
| Engine package | `@lastfootball/lfe`         | `packages/lfe`                         |
| Domain DTOs    | `@lastfootball/domain`      | `packages/domain`                      |
| Hosting        | Contabo VPS, Docker + Caddy | `.github/workflows/deploy-contabo.yml` |
| DB / Auth      | self-hosted Supabase        | `supabase/`                            |
| CI             | GitHub Actions              | `.github/workflows/`                   |
| Env contract   | Zod                         | `apps/web/src/config/env.ts`           |

## Environments

| Name       | Branch | URL                         | Database                    |
| ---------- | ------ | --------------------------- | --------------------------- |
| Local      | —      | `http://localhost:3000`     | local Supabase CLI          |
| Production | `main` | https://www.lastfootball.pl | https://api.lastfootball.pl |

There are no preview deployments.

## Rate limiting

| Surface        | Approach                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------- |
| Auth endpoints | Supabase Auth limits + Cloudflare Turnstile + shared sign-in count (`login-throttle.ts`) |
| Match finalize | per-user + per-match idempotency keys                                                    |

## Observability

- Container logs on the VPS (`docker logs lf-web`)
- Supabase Auth / Postgres logs on the VPS

## Ownership boundaries

- **LFE** — no network, no secrets
- **Web** — only place for Supabase clients + headers
- **Migrations** — only place for schema/RLS SSOT
