import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthStage } from '@/components/auth/AuthStage';
import { SocialPasswordForm, SocialSignupForm } from '@/components/auth/FinishSocialForms';
import { readNote } from '@/lib/auth/social/seal';
import { PROVIDER_NAME, SOCIAL_ERRORS } from '@/lib/auth/social/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Dokończ logowanie',
  robots: { index: false, follow: false },
};

/** After Apple or Google: the terms for a new player, the password for an old account. */
export default async function FinishSocialPage() {
  const pending = await readNote('pending');
  if (!pending) {
    return (
      <AuthStage
        eyebrow="Logowanie"
        title="Zacznij jeszcze raz"
        lead={`${SOCIAL_ERRORS.wygaslo} Jeśli zaczynasz w aplikacji, wróć do niej.`}
      >
        <p className="lf-auth-form__switch">
          <Link href="/login" className="lf-auth-form__link">
            Zaloguj się
          </Link>
        </p>
      </AuthStage>
    );
  }
  const name = PROVIDER_NAME[pending.profile.provider];
  if (pending.existing) {
    return (
      <AuthStage
        eyebrow={`Logowanie przez ${name}`}
        title="Masz już konto"
        lead={`Konto gry ${pending.existing.email} już istnieje. Podaj jego hasło, raz. Potem wejdziesz przez ${name}.`}
      >
        <SocialPasswordForm />
      </AuthStage>
    );
  }
  return (
    <AuthStage
      tone="register"
      eyebrow={`Logowanie przez ${name}`}
      title="Załóż konto"
      lead={`Konto gry powstanie dla adresu ${pending.profile.email}. Zaraz potem stworzysz klub.`}
    >
      <SocialSignupForm />
    </AuthStage>
  );
}
