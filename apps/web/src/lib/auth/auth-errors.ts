import { MIN_PASSWORD } from '@/lib/auth/password-policy';

export function mapAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Nieprawidłowy email lub hasło.';
  if (m.includes('already') && m.includes('register'))
    return 'Konto z tym emailem już istnieje. Zaloguj się.';
  if (m.includes('banned')) return 'Konto jest zablokowane. Napisz na kontakt@lastfootball.pl.';
  if (m.includes('weak') || m.includes('pwned') || m.includes('leaked')) {
    return 'To hasło jest zbyt łatwe albo wyciekło. Wybierz inne.';
  }
  if (m.includes('password')) return `Hasło nie spełnia wymagań (min. ${MIN_PASSWORD} znaków).`;
  if (m.includes('rate')) return 'Zbyt wiele prób. Spróbuj za chwilę.';
  if (m.includes('invalid') && m.includes('email')) return 'Podaj poprawny adres email.';
  return 'Nie udało się dokończyć. Spróbuj ponownie.';
}
