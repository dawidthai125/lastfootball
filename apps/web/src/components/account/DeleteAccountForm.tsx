'use client';

import { useActionState, useState } from 'react';

import { SocialButtons } from '@/components/auth/SocialButtons';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/FormControls';
import { useKeptForm } from '@/components/ui/kept-form';
import { deleteAccount, type DeleteAccountState } from '@/lib/account/delete-account';
import type { SocialProvider } from '@/lib/auth/social/types';

const INITIAL: DeleteAccountState = { error: null };

type DeleteAccountFormProps = {
  readonly clubName: string | null;
  /** Apple or Google accounts that can confirm it instead of the password. */
  readonly providers: readonly SocialProvider[];
  /** The player has just come back from Apple or Google. */
  readonly confirmed: boolean;
  readonly providerError: string | null;
  /** The page this form is on. */
  readonly path: string;
};

export function DeleteAccountForm({
  clubName,
  providers,
  confirmed,
  providerError,
  path,
}: DeleteAccountFormProps) {
  const [open, setOpen] = useState(confirmed || providerError !== null);
  const [state, action, pending] = useActionState(deleteAccount, INITIAL);
  const form = useKeptForm(action, state);

  const error = state.error ?? (confirmed ? null : providerError);

  if (!open) {
    return (
      <Button variant="ghost" size="md" onClick={() => setOpen(true)}>
        Usuń konto
      </Button>
    );
  }
  return (
    <form {...form} style={{ display: 'grid', gap: 'var(--lf-space-2)', maxWidth: '26rem' }}>
      <p style={{ margin: 0 }}>
        Usuniemy na zawsze konto, adres e-mail{clubName ? `, klub ${clubName}` : ''}, zawodników,
        wyniki i powiadomienia. Tego nie da się cofnąć. W tabelach innych graczy zostanie „Klub
        usunięty”.
      </p>
      {confirmed ? (
        <p role="status" style={{ margin: 0 }}>
          Tożsamość potwierdzona. Zostało wpisać słowo USUŃ.
        </p>
      ) : (
        <>
          <Field label="Hasło" htmlFor="delete-password">
            <Input
              id="delete-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              disabled={pending}
            />
          </Field>
          {providers.length > 0 ? (
            <>
              <p style={{ margin: 0 }}>Bez hasła:</p>
              <SocialButtons
                providers={providers}
                purpose="delete"
                next={path}
                label="Potwierdź przez"
              />
            </>
          ) : null}
        </>
      )}
      <Field label="Wpisz USUŃ" htmlFor="delete-confirm">
        <Input id="delete-confirm" name="confirm" autoComplete="off" required disabled={pending} />
      </Field>
      {error ? (
        <p role="alert" style={{ margin: 0, color: 'var(--lf-color-status-danger)' }}>
          {error}
        </p>
      ) : null}
      <div style={{ display: 'flex', gap: 'var(--lf-space-2)' }}>
        <Button type="submit" variant="danger" size="md" disabled={pending}>
          {pending ? 'Usuwam…' : 'Usuń konto na zawsze'}
        </Button>
        <Button variant="ghost" size="md" disabled={pending} onClick={() => setOpen(false)}>
          Anuluj
        </Button>
      </div>
    </form>
  );
}
