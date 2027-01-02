import { router, useLocalSearchParams } from 'expo-router';

import { api, useAction, useClub, useGame, useLoad } from '@/lib/game';
import type { Match, PlayResult } from '@/lib/types';
import { Body, Button, Card, Failure, Loading, Notice, Page } from '@/ui/kit';
import { MatchSides, outcomeText, RivalButton } from '@/ui/match-card';

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const path = `/matches/${encodeURIComponent(id)}`;
  const club = useClub();
  const { refresh } = useGame();
  const { data, error, reload } = useLoad<{
    match: Match;
    block: string | null;
    going: boolean;
    lineupFix?: boolean;
  }>(path);
  const { busy, error: playError, run } = useAction();

  if (!club) return null;
  if (!data) return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;
  const { match, block, going, lineupFix } = data;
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
          <Notice text={playError} />
          {lineupFix ? (
            <Button
              label="Popraw skład"
              busy={busy}
              onPress={() =>
                void run(async () => {
                  await api.post('/actions/lineup', { mode: 'repair' });
                  await reload();
                })
              }
            />
          ) : null}
          <Button
            kind="secondary"
            label="Przejdź do składu"
            onPress={() => router.dismissTo('/squad')}
          />
        </>
      ) : (
        <Card title={going ? 'Mecz trwa' : 'Przed meczem'}>
          <Body>
            {going
              ? 'Wróć do meczu w minucie, w której został przerwany.'
              : 'Zaczyna zapisany skład i taktyka. Na żywo robisz zmiany i wydajesz polecenia.'}
          </Body>
          <Notice text={playError} />
          <Button
            label={going ? 'Wróć do meczu' : 'Prowadź mecz na żywo'}
            disabled={busy}
            onPress={() => router.push({ pathname: '/live/[id]', params: { id } })}
          />
          {going ? null : (
            <Button
              kind="secondary"
              label="Taktyka"
              disabled={busy}
              onPress={() => router.push('/tactics')}
            />
          )}
          <Button
            kind="secondary"
            label={going ? 'Dokończ bez oglądania' : 'Rozegraj od razu'}
            busy={busy}
            onPress={() =>
              void run(async () => {
                try {
                  await api.post<PlayResult>(`${path}/play`, {}, { timeoutMs: 70_000 });
                } finally {
                  // Also after a lost answer: the server may have played it.
                  await Promise.all([reload(), refresh()]);
                }
              })
            }
          />
          <Body small tone="muted">
            Wyniku nie można powtórzyć.
          </Body>
        </Card>
      )}
    </Page>
  );
}
