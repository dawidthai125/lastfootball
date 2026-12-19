import { useState } from 'react';
import { View } from 'react-native';

import { trainingLock } from '@/lib/format';
import { api, useAction, useLoad } from '@/lib/game';
import type { Choice, Training } from '@/lib/types';
import { Body, Button, Card, Fact, Failure, Loading, Notice, Option, Page } from '@/ui/kit';

export default function TrainingScreen() {
  const { data, error, reload } = useLoad<Training>('/training');
  const { busy, error: runError, run } = useAction();
  const [focus, setFocus] = useState<string | null>(null);
  const [intensity, setIntensity] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!data) return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;
  const focusId = focus ?? data.defaults.focusId;
  const intensityId = intensity ?? data.defaults.intensityId;
  const lock = trainingLock(data);

  return (
    <Page
      footer={
        <>
          <Notice text={runError ?? error} />
          {done ? <Notice tone="ok" text="Trening wykonany." /> : null}
          {lock ? (
            <Body tone="muted">{lock}</Body>
          ) : (
            <Button
              label="Przeprowadź trening"
              busy={busy}
              onPress={() =>
                void run(async () => {
                  const answer = await api.post<{ skipped: boolean }>('/training', {
                    focusId,
                    intensityId,
                  });
                  setDone(!answer.skipped);
                  await reload();
                })
              }
            />
          )}
        </>
      }
    >
      <Card title="Kadra">
        <Fact label="Gotowi" value={String(data.readiness.ready)} />
        <Fact label="Zmęczeni" value={String(data.readiness.tired)} />
        <Fact label="Kontuzjowani" value={String(data.readiness.injured)} />
        <Fact label="Zawieszeni" value={String(data.readiness.suspended)} />
      </Card>
      <Choices title="Nastawienie" choices={data.focuses} value={focusId} onChange={setFocus} />
      <Choices
        title="Obciążenie"
        choices={data.intensities}
        value={intensityId}
        onChange={setIntensity}
      />
    </Page>
  );
}

function Choices({
  title,
  choices,
  value,
  onChange,
}: {
  title: string;
  choices: readonly Choice[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <Card title={title}>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {choices.map((choice) => (
          <Option
            key={choice.id}
            label={choice.label}
            description={choice.description}
            selected={choice.id === value}
            onPress={() => onChange(choice.id)}
          />
        ))}
      </View>
    </Card>
  );
}
