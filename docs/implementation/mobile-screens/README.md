# Ekrany aplikacji na telefon

Zrzuty z działającej aplikacji (`apps/mobile`, podgląd w przeglądarce 390 × 844) na testowej bazie.
Nazwy klubów są wymyślone. Plan: [`MOBILE-APP-01-PLAN.md`](../MOBILE-APP-01-PLAN.md).

## Nawigacja

```mermaid
flowchart TD
  L[Logowanie] -->|brak klubu| Z[Zakładanie klubu]
  Z --> P[Pierwszy mecz]
  L -->|klub gotowy| K
  P --> K
  subgraph Pasek[Dolny pasek]
    K[Klub]
    S[Skład]
    M[Mecze]
    T[Tabela]
    W[Więcej]
  end
  K --> X[Mecz]
  M --> X
  K --> R[Trening]
  W --> R
  W --> H[Sklep]
  W --> A[Konto]
```

O tym, który ekran jest otwarty, decyduje stan konta z `GET /api/v1/me`. Link nie otworzy ekranu
przed czasem. Z pasków schodzą tylko ekrany z przyciskiem „Wróć”.

## Układ

- Jedna kolumna, odstęp 16 px od krawędzi, karty z ramką jak na stronie.
- Jeden złoty przycisk na ekran: to jest główna czynność. Reszta przycisków jest ciemna.
- Przycisk zapisu w składzie, treningu i zakładaniu klubu stoi na dole, przy kciuku.
- Złoty tekst: wybór i ostrzeżenie. Zielony: wygrana. Czerwony: porażka i usuwanie konta.
- Każdy stan ma też słowo, nie tylko kolor.

## Ekrany

| Logowanie                       | Zakładanie klubu                              | Pierwszy mecz                           | Klub                  |
| ------------------------------- | --------------------------------------------- | --------------------------------------- | --------------------- |
| ![Logowanie](01-logowanie.webp) | ![Zakładanie klubu](02-zakladanie-klubu.webp) | ![Pierwszy mecz](03-pierwszy-mecz.webp) | ![Klub](04-klub.webp) |

| Skład                   | Zmiana w składzie                          | Mecze                   | Mecz przed grą                        |
| ----------------------- | ------------------------------------------ | ----------------------- | ------------------------------------- |
| ![Skład](05-sklad.webp) | ![Zmiana w składzie](06-sklad-zmiana.webp) | ![Mecze](07-mecze.webp) | ![Mecz przed grą](08-mecz-przed.webp) |

| Mecz po grze                     | Tabela                    | Więcej                    | Trening                     |
| -------------------------------- | ------------------------- | ------------------------- | --------------------------- |
| ![Mecz po grze](09-mecz-po.webp) | ![Tabela](10-tabela.webp) | ![Więcej](11-wiecej.webp) | ![Trening](12-trening.webp) |

| Sklep (zamknięty)       | Konto                   |
| ----------------------- | ----------------------- |
| ![Sklep](13-sklep.webp) | ![Konto](14-konto.webp) |
