# Deployment

Since 2026-12-07 Last Football runs entirely on a Contabo VPS (Germany). Vercel and Supabase Cloud are no longer used.

## Production

| Part     | Where                                                                     |
| -------- | ------------------------------------------------------------------------- |
| Web app  | https://www.lastfootball.pl (container `lf-web`, `127.0.0.1:3110`, Caddy) |
| API / DB | self-hosted Supabase, https://api.lastfootball.pl (`/srv/supabase-lf`)    |
| DNS      | Cloudflare                                                                |
| E-mail   | Resend (`powiadomienia@lastfootball.pl`)                                  |
| Backups  | DB dump daily at 03:15, kept 14 days, plus off-server copy                |

## How a release ships

1. PR into protected `main`, CI green (format, typecheck, lint, test, build, secret scan).
2. Merge. `.github/workflows/deploy-contabo.yml` runs on push to `main`:
   - `npm ci`, Next.js standalone build (`NEXT_PUBLIC_*` baked in at build time),
   - bundle uploaded over SSH as a restricted deploy user (forced command),
   - container `lf-web` replaced; on a failed health check the previous version is restored,
   - smoke test against https://www.lastfootball.pl.
3. Update `CHANGELOG.md`.

## Environment variables

Runtime secrets live only on the server (`/srv/lastfootball-web/web.env`, `/srv/supabase-lf/.env`) and in GitHub Actions secrets. Never commit them.

| Variable                        | Where                         |
| ------------------------------- | ----------------------------- |
| `NEXT_PUBLIC_APP_URL`           | build + server                |
| `NEXT_PUBLIC_SUPABASE_URL`      | build (`api.lastfootball.pl`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | build (GitHub secret)         |
| `SUPABASE_SERVICE_ROLE_KEY`     | server only (secret)          |
| `CRON_SECRET`                   | server only (secret)          |
| `RESEND_API_KEY`, `NOTIFY_FROM` | server only                   |
| `NEXT_TELEMETRY_DISABLED`       | `1`                           |

Never put service-role keys in `NEXT_PUBLIC_*`.

## Powiadomienia (D132)

- Push jest wyłączony.
- E-mail: konto Resend, zweryfikowana domena nadawcy (SPF, DKIM, DMARC), `RESEND_API_KEY` i `NOTIFY_FROM`, np. `Last Football <powiadomienia@lastfootball.pl>`. Bez obu kanał jest wyłączony.
- Harmonogram: migracja `20261124151000_notify_schedule.sql` (`pg_cron` + `pg_net`) co 30 minut woła adres z `server_secrets` tokenem `notify_token`. Bez wiersza `notify_url` nic nie robi.
- Wyłączenie: `select cron.unschedule('lf-notify');`.

## Headers / security

`apps/web/next.config.ts`: CSP, HSTS, frame-ancestors, nosniff, referrer, permissions-policy.

## Database migrations

Migrations live in `supabase/migrations/`. Apply them to the self-hosted database through `psql` inside the `lf-supabase-db` container (see the ops notes); regenerate types with `npm run db:types` (`LF_DB_URL`).
