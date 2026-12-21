import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api, useAction, useLoad } from '@/lib/game';
import type { Match } from '@/lib/types';
import {
  Body,
  Button,
  Card,
  Failure,
  Field,
  Heading,
  Loading,
  Notice,
  Option,
  Page,
} from '@/ui/kit';

const REASONS = [
  { id: 'name', label: 'Nazwa klubu' },
  { id: 'cheating', label: 'Nieuczciwa gra' },
  { id: 'other', label: 'Coś innego' },
] as const;

/** Opened with the id of a match: the server finds the opponent itself. */
export default function RivalScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const path = `/matches/${encodeURIComponent(id)}`;
  const { data, error, reload } = useLoad<{ match: Match }>(path);
  const hiding = useAction();
  const report = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REASONS)[number]['id']>('name');
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState<string | null>(null);

  if (!data) return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;
  const { name, playerClubId, hidden } = data.match.opponent;
  if (!playerClubId)
    return <Failure text="Tym klubem gra komputer." onRetry={() => void reload()} />;

  return (
    <Page>
      <Heading>{name}</Heading>
      <Notice text={error} />
      <Card title="Zgłoszenie">
        {sent ? (
          <Notice tone="ok" text={sent} />
        ) : open ? (
          <>
            <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
              {REASONS.map((item) => (
                <Option
                  key={item.id}
                  label={item.label}
                  selected={item.id === reason}
                  onPress={() => setReason(item.id)}
                />
              ))}
            </View>
            <Field
              label="Co się stało? (nieobowiązkowe)"
              value={details}
              onChangeText={setDetails}
              maxLength={300}
              returnKeyType="done"
            />
            <Notice text={report.error} />
            <Button
              label="Wyślij zgłoszenie"
              busy={report.busy}
              onPress={() =>
                void report.run(async () => {
                  const answer = await api.post<{ message: string }>(`${path}/report`, {
                    reason,
                    details: details.trim(),
                  });
                  setSent(answer.message);
                })
              }
            />
            <Button
              kind="secondary"
              label="Anuluj"
              disabled={report.busy}
              onPress={() => setOpen(false)}
            />
          </>
        ) : (
          <>
            <Body>Zła nazwa albo nieuczciwa gra? Napisz do nas, sprawdzimy to.</Body>
            <Button kind="secondary" label="Zgłoś klub" onPress={() => setOpen(true)} />
          </>
        )}
      </Card>
      <Card title="Ukrywanie">
        <Body>
          {hidden
            ? 'Nazwa tego klubu jest ukryta na Twoim koncie.'
            : 'Zamiast nazwy tego klubu zobaczysz w aplikacji „Ukryty klub”. Cofniesz to w każdej chwili.'}
        </Body>
        <Notice text={hiding.error} />
        <Button
          kind="secondary"
          label={hidden ? 'Pokaż klub' : 'Ukryj klub'}
          busy={hiding.busy}
          onPress={() =>
            void hiding.run(async () => {
              if (hidden) await api.del(`/hidden-clubs/${playerClubId}`);
              else await api.post(`${path}/hide`, {});
              await reload();
            })
          }
        />
      </Card>
    </Page>
  );
}
