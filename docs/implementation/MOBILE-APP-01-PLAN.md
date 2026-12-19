# MOBILE-APP-01 — aplikacja na telefon (Android i iOS)

Stan: 2026-12-19. Właściciel zlecił pierwszą wersję. Decyzje właściciela:

1. Te same konta co na stronie, bez osobnych kont w aplikacji.
2. Expo (React Native, TypeScript) w `apps/mobile`.
3. Zakupy w aplikacji są częścią pierwszej wersji.
4. Powiadomienia push są wyłączone.

## Zasada

Telefon tylko pokazuje i prosi. Wszystkie reguły gry liczy serwer tym samym kodem co strona.
Aplikacja nie łączy się z bazą: rozmawia tylko z `/api/v1` na `www.lastfootball.pl`.

```mermaid
flowchart LR
  App[Aplikacja Expo] -->|Bearer| API["/api/v1 (Next.js)"]
  Web[Strona] -->|ciasteczka| Actions[Server actions]
  API --> Actions
  Actions --> DB[(Supabase, RLS)]
  App -->|zakup| Store[Apple / Google]
  App -->|dowód zakupu| API
  API -->|sprawdzenie| Store
  Store -->|zwrot| API
```

## Ekrany pierwszej wersji

| Ekran            | Co robi                                                   | API                                          |
| ---------------- | --------------------------------------------------------- | -------------------------------------------- |
| Logowanie        | e-mail i hasło; rejestracja i nowe hasło otwierają stronę | `POST auth/login`, `auth/refresh`            |
| Zakładanie klubu | nazwa, skrót, kolory, herb                                | `GET club/options`, `POST club`              |
| Pierwszy mecz    | jeden przycisk, potem wynik                               | `POST matches/first/play`                    |
| Klub (start)     | następny mecz, finanse, stan                              | `GET me`, `GET matches`                      |
| Skład            | kadra, jedenastka                                         | `GET squad`, `PUT squad/lineup`              |
| Mecze i mecz     | terminarz, wynik, rozegranie meczu                        | `GET matches`, `GET/POST matches/:id(/play)` |
| Tabela           | tabela ligi                                               | `GET table`                                  |
| Trening          | nastawienie i obciążenie                                  | `GET/POST training`                          |
| Sklep            | produkty, „Przywróć zakupy”                               | `GET shop`, `POST purchases/verify`          |
| Konto            | wylogowanie, regulamin, prywatność, usunięcie konta       | `POST auth/logout`, `DELETE account`         |

Poza pierwszą wersją: decyzje w trakcie meczu, transfery, akademia, skauting, sponsorzy,
logowanie Apple i Google, powiadomienia push, praca bez internetu.

## Co już było i zostało użyte

| Część                    | Użycie                                                                    |
| ------------------------ | ------------------------------------------------------------------------- |
| Konta (Supabase Auth)    | bez zmian; telefon dostaje zwykły token sesji                             |
| `createClient()` serwera | rozszerzone: w żądaniu `/api/v1` działa na tokenie zamiast ciasteczek     |
| Server actions           | wołane wprost: klub, pierwszy mecz, mecz, skład, trening, usunięcie konta |
| RLS i funkcje w bazie    | bez zmian; drugi poziom ochrony przed cudzym klubem                       |
| Limit rejestracji        | zostaje na stronie (Turnstile), aplikacja ją otwiera                      |

Brakowało: logowania tokenem, limitów zapytań, odpowiedzi JSON i zakupów.

## Etapy

Zrobione: 1, 2 (wyłączone), 3 (kod aplikacji). Dalej potrzebna zgoda właściciela.

| Etap | Wynik                                                       | Warunek                          |
| ---- | ----------------------------------------------------------- | -------------------------------- |
| 1    | `/api/v1` z testami                                         | —                                |
| 2    | Zakupy na serwerze, wyłączone do czasu konfiguracji sklepów | migracja dodająca, kopia bazy    |
| 3    | Aplikacja `apps/mobile`, testowy Android                    | etap 1                           |
| 4    | Wpisy w sklepach, produkty, ceny, klucze serwera            | zgoda właściciela                |
| 5    | Regulamin i polityka prywatności z zakupami                 | zgoda właściciela, przed sklepem |
| 6    | Testy zamknięte, potem ocena sklepów                        | zgoda właściciela                |
| 7    | Decyzje w trakcie meczu, logowanie Apple i Google           | po pierwszej wersji              |

## Zakupy

- Strona niczego dziś nie sprzedaje. Regulamin mówi, że gra jest bezpłatna.
- Produkt nie może kupić poziomu, prestiżu, reputacji, wyniku, awansu ani postępu treningu
  (GDD §27). Na start: rzeczy kosmetyczne kupowane raz, na stałe.
- Serwer sprawdza każdy zakup w sklepie. Jedna transakcja należy do jednego konta.
- Zwrot w sklepie odbiera produkt. „Przywróć zakupy” działa na obu systemach.
- Bez kluczy sklepów punkty zakupów odpowiadają „wyłączone”.

## Ryzyka

| Ryzyko                                | Co robimy                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------ |
| Dostęp do cudzego klubu               | żaden punkt nie przyjmuje id klubu; testy prób; RLS w bazie                    |
| Zgadywanie haseł                      | limity na adres, konto i parę adres-konto                                      |
| Stara aplikacja po zmianie API        | ścieżka `/v1`; zmiany tylko dodające, inaczej `/v2`                            |
| Podwójne zaliczenie zakupu            | unikalna transakcja w bazie, zapis w jednej operacji                           |
| Automatyczne łączenie kont po e-mailu | konta strony mogą mieć niepotwierdzony adres: łączyć tylko z zalogowanej sesji |
| Odrzucenie w sklepie                  | usuwanie konta i przywracanie zakupów w aplikacji, zgodne opisy danych         |
| Limity liczone w pamięci              | wystarczą dla jednego procesu; przy drugim przenieść do wspólnego miejsca      |

## Układ i nawigacja

Projekt ekranów: `docs/implementation/mobile-screens/`. Dolny pasek: Klub, Skład, Mecze, Tabela,
Więcej (Trening, Sklep, Konto). Barwy i odstępy jak na stronie. Pola dotyku co najmniej 48 px.
