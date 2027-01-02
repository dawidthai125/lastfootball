'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { setReminders, type ReminderActionState } from '@/lib/notifications/actions-reminders';

const INITIAL: ReminderActionState = { error: null };

/** Asked once on the hub (D183). Any answer is a choice, so it does not come back. */
export function ReminderOffer({ text }: { readonly text: string }) {
  const [state, action, pending] = useActionState(setReminders, INITIAL);
  return (
    <Panel title="Przypomnieć o meczu?">
      <p style={{ margin: 0 }}>{text}</p>
      <form
        action={action}
        style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.75rem' }}
      >
        <Button type="submit" name="mode" value="on" variant="primary" size="md" disabled={pending}>
          Włącz przypomnienia
        </Button>
        <Button
          type="submit"
          name="mode"
          value="off"
          variant="default"
          size="md"
          disabled={pending}
        >
          Nie, dziękuję
        </Button>
      </form>
      {state.error ? (
        <p role="alert" style={{ margin: '0.5rem 0 0' }}>
          {state.error}
        </p>
      ) : null}
    </Panel>
  );
}
