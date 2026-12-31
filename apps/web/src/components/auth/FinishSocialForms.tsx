'use client';

import Link from 'next/link';
import { useActionState, useEffect, type ReactNode } from 'react';

import { Checkbox, Field, Input } from '@/components/ui/FormControls';
import { useKeptForm } from '@/components/ui/kept-form';
import { finishSocialSignup, linkWithPassword, type FinishState } from '@/lib/auth/social/actions';
import { LEGAL } from '@/lib/legal';

const INITIAL: FinishState = { error: null, appUrl: null };

function FinishForm({
  run,
  submit,
  busy,
  children,
}: {
  readonly run: typeof finishSocialSignup;
  readonly submit: string;
  readonly busy: string;
  readonly children: (pending: boolean) => ReactNode;
}) {
  const [state, action, pending] = useActionState(run, INITIAL);
  const form = useKeptForm(action, state);
  const { appUrl } = state;

  useEffect(() => {
    if (appUrl) window.location.href = appUrl;
  }, [appUrl]);

  if (appUrl) {
    return (
      <div className="lf-auth-form">
        <p className="lf-auth-form__info" role="status">
          Gotowe. Wracasz do aplikacji.
        </p>
        <a href={appUrl} className="lf-landing__cta lf-landing__cta--primary lf-auth-form__submit">
          Wróć do aplikacji
        </a>
      </div>
    );
  }
  return (
    <form {...form} className="lf-auth-form">
      {state.error ? (
        <p className="lf-auth-form__error" role="alert">
          {state.error}
        </p>
      ) : null}
      {children(pending)}
      <button
        type="submit"
        className="lf-landing__cta lf-landing__cta--primary lf-auth-form__submit"
        disabled={pending}
      >
        {pending ? busy : submit}
      </button>
    </form>
  );
}

export function SocialSignupForm() {
  return (
    <FinishForm run={finishSocialSignup} submit="Załóż konto" busy="Tworzenie konta…">
      {(pending) => (
        <>
          <div className="lf-auth-form__terms">
            <Checkbox
              name="age"
              required
              disabled={pending}
              label={`Mam ukończone ${LEGAL.minAge} lat`}
            />
          </div>
          <div className="lf-auth-form__terms">
            <Checkbox name="terms" required disabled={pending} label="Akceptuję" />
            <span className="lf-auth-form__terms-links">
              <Link href="/regulamin" target="_blank" className="lf-auth-form__link">
                Regulamin
              </Link>
              {' i '}
              <Link href="/prywatnosc" target="_blank" className="lf-auth-form__link">
                Politykę prywatności
              </Link>
            </span>
          </div>
        </>
      )}
    </FinishForm>
  );
}

export function SocialPasswordForm() {
  return (
    <FinishForm run={linkWithPassword} submit="Połącz i wejdź" busy="Łączenie…">
      {(pending) => (
        <>
          <Field label="Hasło do konta gry" htmlFor="link-password">
            <Input
              id="link-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              disabled={pending}
            />
          </Field>
          <p className="lf-auth-form__switch">
            <Link href="/forgot-password" className="lf-auth-form__link">
              Nie pamiętam hasła
            </Link>
          </p>
        </>
      )}
    </FinishForm>
  );
}
