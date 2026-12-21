import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api, useAction, useClub, useGame, useLoad } from '@/lib/game';
import type { Match, PlayResult } from '@/lib/types';
import { Body, Button, Card, Failure, Loading, Notice, Option, Page } from '@/ui/kit';
import { MatchSides, outcomeText, RivalButton } from '@/ui/match-card';

const FORMATIONS = ['4-4-2', '4-3-3'] as const;

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const path = `/matches/${encodeURIComponent(id)}`;
  const club = useClub();
  const { refresh } = useGame();
  const { data, error, reload } = useLoad<{ match: Match; block: string | null }>(path);
  const { busy, error: playError, run } = useAction();
  const [formation, setFormation] = useState<(typeof FORMATIONS)[number]>('4-4-2');

  if (!club) return null;
  if (!data) return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;
  const { match, block } = data;
  const outcome = outcomeText(match);

  return (
    <Page>
      <MatchSides match={match} club={club} />
      {outcome ? (
        <Body bold style={{ textAlign: 'center', fontSize: 20, color: outcome.tint }}>
          {outcome.label}
        </Body>
      ) : null}
      <RivalButton match={match} />
      {match.note ? <Body tone="muted">{match.note}</Body> : null}
      {match.status === 'played' ? null : block ? (
        <>
          <Notice tone="warn" text={block} />
          <Button
            kind="secondary"
            label="Przejdź do składu"
            onPress={() => router.dismissTo('/squad')}
          />
        </>
      ) : (
        <Card title="Ustawienie">
          <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
            {FORMATIONS.map((shape) => (
              <Option
                key={shape}
                label={shape}
                selected={shape === formation}
                onPress={() => setFormation(shape)}
              />
            ))}
          </View>
          <Body small tone="muted">
            Grają zawodnicy zapisani w składzie. Wyniku nie można powtórzyć.
          </Body>
          <Notice text={playError} />
          <Button
            label="Zagraj mecz"
            busy={busy}
            onPress={() =>
              void run(async () => {
                try {
                  await api.post<PlayResult>(`${path}/play`, { formation }, { timeoutMs: 70_000 });
                } finally {
                  // Also after a lost answer: the server may have played it.
                  await Promise.all([reload(), refresh()]);
                }
              })
            }
          />
        </Card>
      )}
    </Page>
  );
}
