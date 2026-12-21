# API Index — Last Football

## Cel dokumentu

Indeks **aktualnych** API: LFE + web match pipeline.  
Szczegóły w dokumentach powiązanych — tu tylko mapa.

## LFE (`@lastfootball/lfe`) · `0.9.1-match-ai01`

| Obszar          | Dokument                                                           | Entry points (skrót)                                    |
| --------------- | ------------------------------------------------------------------ | ------------------------------------------------------- |
| Session         | [lfe/PUBLIC_API.md](./lfe/PUBLIC_API.md)                           | `createMatch`, `MatchSession`                           |
| Gameplay        | [lfe/GAMEPLAY_MATCH_STACK.md](./lfe/GAMEPLAY_MATCH_STACK.md)       | tactics cmds, `GAMEPLAY_MATCH_EVENTS`, `gameplay`       |
| Match AI        | ten sam                                                            | `decidePossessionFromState`, `decideActionFromState`, … |
| Match Engine    | ten sam                                                            | `simulateMatchTick` (wewnętrznie przez session)         |
| Status          | —                                                                  | `getEngineStatus`, `LFE_VERSION`                        |
| Freeze contract | [lfe/LFE_ARCHITECTURE_FREEZE.md](./lfe/LFE_ARCHITECTURE_FREEZE.md) | PUBLIC v1                                               |

**App rule:** mutacje tylko `session.dispatch` / session shortcuts; AI/Engine nie z UI.

## Web gameplay (`apps/web/src/gameplay`)

| Obszar           | Dokument                                               | Entry points (skrót)                                                         |
| ---------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| LiveMatchRuntime | [web/MATCH_UI_PIPELINE.md](./web/MATCH_UI_PIPELINE.md) | `LiveMatchRuntime`, `useLiveMatchRuntime`, `MatchSessionDataError`           |
| Canvas           | ten sam                                                | `createMatchCanvasHost`, `createMatchCanvasRenderer`, `MatchCanvasReadModel` |
| Replay           | ten sam                                                | `createReplayBuffer`, `createReplayController`                               |
| Barrel           | `gameplay/index.ts`                                    | re-export powyżej                                                            |

## Aplikacja na telefon (`apps/web/src/app/api/v1`)

Plan: [implementation/MOBILE-APP-01-PLAN.md](./implementation/MOBILE-APP-01-PLAN.md).
Każde żądanie poza logowaniem wymaga `Authorization: Bearer <token>`; ciasteczka nie działają.
Odpowiedź: `{ "data": … }` albo `{ "error": { "code", "message" } }`. Żaden punkt nie przyjmuje id klubu.

| Metoda i ścieżka                          | Co robi                                                  |
| ----------------------------------------- | -------------------------------------------------------- |
| `POST /auth/login`, `/refresh`, `/logout` | sesja telefonu; wylogowanie kończy tylko tę sesję        |
| `GET /me`                                 | następny krok: `create_club`, `first_match` albo `ready` |
| `GET /club/options`, `GET·POST /club`     | kolory i herby, klub, założenie klubu                    |
| `GET /squad`, `PUT /squad/lineup`         | kadra i jedenastka                                       |
| `GET /matches`, `GET /matches/:id`        | terminarz i mecz                                         |
| `POST /matches/:id/play`                  | rozegranie meczu na serwerze; `first` to pierwszy mecz   |
| `POST /matches/:id/report`                | zgłoszenie klubu rywala, ta sama droga co na stronie     |
| `POST /matches/:id/hide`                  | ukrycie nazwy klubu rywala na tym koncie                 |
| `GET /hidden-clubs`, `DELETE /:id`        | lista ukrytych klubów i cofnięcie                        |
| `GET /table`                              | tabela ligi                                              |
| `GET·POST /training`                      | trening                                                  |
| `DELETE /account`                         | usunięcie konta: hasło i słowo `USUŃ`                    |

Zakupy (wyłączone, dopóki serwer nie ma kluczy sklepów; `SHOP_OPEN_FOR` mówi, kto je widzi: lista kont
albo `all`, puste = nikt; migracja `20261219100000_store_purchases.sql`):

| Metoda i ścieżka                                 | Co robi                                                                           |
| ------------------------------------------------ | --------------------------------------------------------------------------------- |
| `GET /shop`                                      | produkty i to, co gracz już ma; ceny podaje sklep w telefonie                     |
| `POST /purchases/verify`                         | sprawdza zakup w sklepie i przypisuje go do konta; służy też do „Przywróć zakupy” |
| `POST /purchases/notifications/apple`, `/google` | zwroty zgłoszone przez sklep; stan zawsze czytany ponownie ze sklepu              |

Kody błędów: 400 złe dane, 401 brak sesji, 404 nie ma lub nie Twoje, 409 nie teraz, 422 odmowa reguły
gry, 429 limit (`Retry-After`), 503 chwilowa awaria (aplikacja nie wylogowuje gracza).

## Post Match (`apps/web/src/components/match/post-match`)

|      |                                                                                        |
| ---- | -------------------------------------------------------------------------------------- |
| API  | `PostMatchView`, `buildPostMatchSummary`, `findReplayIndexForEvent`, `isMatchFinished` |
| Docs | [web/MATCH_UI_PIPELINE.md](./web/MATCH_UI_PIPELINE.md)                                 |

## Agent start

[`AI-HANDOFF.md`](./AI-HANDOFF.md)

## Last updated

2026-07-23 — LFE-DOCS-SYNC-01
