'use client';

import { useActionState } from 'react';

import { talkWithPlayer, type PlayerTalkState } from '@/lib/squad/actions-talk';
import { TALK_HINT, TALK_LABEL, TALK_TONES } from '@/lib/squad/player-talk';

const INITIAL: PlayerTalkState = {};

export function PlayerTalkForm({ playerId }: { readonly playerId: string }) {
  const [state, action, pending] = useActionState(talkWithPlayer, INITIAL);
  return (
    <form action={action} style={{ marginTop: '0.75rem' }}>
      <input type="hidden" name="playerId" value={playerId} />
      <p style={{ margin: '0 0 0.5rem' }}>{TALK_HINT}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        {TALK_TONES.map((tone) => (
          <button key={tone} type="submit" name="tone" value={tone} disabled={pending}>
            {TALK_LABEL[tone]}
          </button>
        ))}
      </div>
      {state.error ? (
        <p role="alert" style={{ margin: '0.5rem 0 0' }}>
          {state.error}
        </p>
      ) : null}
      {state.message ? (
        <p role="status" style={{ margin: '0.5rem 0 0' }}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
