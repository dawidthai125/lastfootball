import { NextResponse } from 'next/server';
import type { z } from 'zod';

export const API_ERRORS = {
  bad_request: [400, 'Nieprawidłowe dane.'],
  unauthorized: [401, 'Zaloguj się ponownie.'],
  not_found: [404, 'Nie znaleziono.'],
  no_club: [409, 'Najpierw załóż klub.'],
  first_match: [409, 'Najpierw rozegraj pierwszy mecz.'],
  conflict: [409, 'Tego nie można teraz zrobić.'],
  too_large: [413, 'Za dużo danych.'],
  rejected: [422, 'Nie udało się. Sprawdź dane.'],
  rate_limited: [429, 'Zbyt wiele prób. Spróbuj za chwilę.'],
  server_error: [500, 'Coś poszło nie tak. Spróbuj ponownie.'],
  shop_off: [503, 'Zakupy są jeszcze wyłączone.'],
  unavailable: [503, 'Usługa jest teraz niedostępna. Spróbuj za chwilę.'],
} as const satisfies Record<string, readonly [number, string]>;

export type ApiErrorCode = keyof typeof API_ERRORS;

const NO_STORE = { 'Cache-Control': 'no-store' };
const MAX_BODY = 16_000;

export function ok(data: unknown, status = 200): NextResponse {
  return NextResponse.json({ data }, { status, headers: NO_STORE });
}

export function fail(code: ApiErrorCode, message?: string, retryAfter?: number): NextResponse {
  const [status, fallback] = API_ERRORS[code];
  return NextResponse.json(
    { error: { code, message: message ?? fallback } },
    {
      status,
      headers: retryAfter ? { ...NO_STORE, 'Retry-After': String(retryAfter) } : NO_STORE,
    },
  );
}

/** Sentences of the shared actions stay as they are. An ended session gets its own code. */
export function failFromAction(message: string): NextResponse {
  return fail(message.startsWith('Sesja wygasła') ? 'unauthorized' : 'rejected', message);
}

export function bearerToken(headers: Headers): string | null {
  const match = /^Bearer ([A-Za-z0-9._~+/=-]{20,4096})$/i.exec(headers.get('authorization') ?? '');
  return match?.[1] ?? null;
}

async function readLimited(request: Request, maxBytes: number): Promise<string | null> {
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Parsed body, or the refusal to send back. */
export async function readBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  maxBytes = MAX_BODY,
): Promise<{ value: T } | { refusal: NextResponse }> {
  const text = await readLimited(request, maxBytes);
  if (text === null) return { refusal: fail('too_large') };
  let raw: unknown;
  try {
    raw = text ? JSON.parse(text) : {};
  } catch {
    return { refusal: fail('bad_request') };
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? { value: parsed.data } : { refusal: fail('bad_request') };
}

export function formOf(fields: Readonly<Record<string, string>>): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  return form;
}

/** The shared actions end a success with a page redirect. For the app that means "done". */
export async function settleAction<T>(work: () => Promise<T>): Promise<T | 'redirected'> {
  try {
    return await work();
  } catch (error) {
    const digest = (error as { digest?: unknown } | null)?.digest;
    if (typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT')) return 'redirected';
    throw error;
  }
}
