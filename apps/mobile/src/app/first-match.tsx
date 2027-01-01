import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { OUTCOME_LABEL, outcomeOf } from '@/lib/format';
import { api, useAction, useClub, useGame } from '@/lib/game';
import type { PlayResult } from '@/lib/types';
import { Body, Button, Card, Crest, Heading, Notice, Page } from '@/ui/kit';

export default function FirstMatch() {
  const club = useClub();
  const { refresh, error: refreshError } = useGame();
  const { busy, error, run } = useAction();
  const [score, setScore] = useState<PlayResult['score']>(null);
  if (!club) return null;
  return (
    <Page>
      <View style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
        <Crest id={club.crestTemplateId} drawn={club.crestSvg} size={112} />
        <Heading>{club.name}</Heading>
        <Body tone="muted">{club.leagueLabel}</Body>
      </View>
      {score ? (
        <Card title={OUTCOME_LABEL[outcomeOf(score.home, score.away, true)]}>
          <Heading style={{ textAlign: 'center', fontSize: 40 }}>
            {`${score.home}:${score.away}`}
          </Heading>
          <Body>
            Pierwszy mecz za wami. Skład, terminarz, tabela i reszta klubu są już otwarte.
          </Body>
          <Notice text={refreshError} />
          <Button label="Wejdź do klubu" busy={busy} onPress={() => void run(refresh)} />
        </Card>
      ) : (
        <Card title="Czas na pierwszy mecz">
          <Body>
            Drużyna jest gotowa. Po tym meczu otworzą się skład, terminarz, tabela i reszta klubu.
          </Body>
          <Notice text={error} />
          <Button
            label="Prowadź mecz na żywo"
            disabled={busy}
            onPress={() => router.push({ pathname: '/live/[id]', params: { id: 'first' } })}
          />
          <Button
            kind="secondary"
            label="Rozegraj od razu"
            busy={busy}
            onPress={() =>
              void run(async () => {
                let result: PlayResult | null = null;
                try {
                  result = await api.post<PlayResult>(
                    '/matches/first/play',
                    {},
                    { timeoutMs: 70_000 },
                  );
                } finally {
                  // The club opens with the next refresh, so a known result is shown first.
                  // After a lost answer the server may have played it: ask.
                  if (result?.score) setScore(result.score);
                  else await refresh();
                }
              })
            }
          />
        </Card>
      )}
      <Button
        kind="secondary"
        label="Konto i wylogowanie"
        onPress={() => router.push('/account')}
      />
    </Page>
  );
}
