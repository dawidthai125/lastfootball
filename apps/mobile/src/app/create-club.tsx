import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { View, type TextInput } from 'react-native';

import { api, useAction, useGame, useLoad } from '@/lib/game';
import { useKept } from '@/lib/kept';
import type { ClubOptions } from '@/lib/types';
import { Button, Card, Crest, Failure, Field, Loading, Notice, Option, Page } from '@/ui/kit';

export default function CreateClub() {
  const { refresh } = useGame();
  const { data, error: loadError, reload } = useLoad<ClubOptions>('/club/options');
  const { busy, error, run } = useAction();
  const [name, setName] = useKept('club.name');
  const shortNameField = useRef<ComponentRef<typeof TextInput>>(null);
  const [shortName, setShortName] = useKept('club.short');
  const [colorId, setColorId] = useState<string | null>(null);
  const [crestId, setCrestId] = useState<string | null>(null);

  if (!data) {
    return loadError ? <Failure text={loadError} onRetry={() => void reload()} /> : <Loading />;
  }
  const colors = data.colors.find((c) => c.id === colorId) ?? data.colors[0];
  const crest = data.crests.find((c) => c.id === crestId) ?? data.crests[0];
  const submit = () =>
    void run(async () => {
      if (!colors || !crest) return;
      await api.post('/club', {
        name: name.trim(),
        shortName: shortName.trim().toUpperCase(),
        primaryColor: colors.primary,
        secondaryColor: colors.secondary,
        crestTemplateId: crest.id,
      });
      await refresh();
      setName('');
      setShortName('');
    });

  return (
    <Page
      footer={
        <>
          <Notice text={error} />
          <Button
            label="Załóż klub"
            onPress={submit}
            busy={busy}
            disabled={name.trim().length < 3 || shortName.trim().length < 3}
          />
        </>
      }
    >
      <Card title="Nazwa">
        <Field
          label="Nazwa klubu"
          hint="3–24 znaki"
          value={name}
          onChangeText={setName}
          maxLength={24}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => shortNameField.current?.focus()}
        />
        <Field
          ref={shortNameField}
          label="Skrót"
          hint="3–4 litery lub cyfry"
          value={shortName}
          onChangeText={setShortName}
          maxLength={4}
          autoCapitalize="characters"
          autoCorrect={false}
        />
      </Card>
      <Card title="Barwy">
        <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
          {data.colors.map((c) => (
            <Option
              key={c.id}
              label={c.label}
              selected={c.id === colors?.id}
              onPress={() => setColorId(c.id)}
            >
              <View style={{ flexDirection: 'row', borderRadius: 6, overflow: 'hidden' }}>
                <View style={{ width: 24, height: 24, backgroundColor: c.primary }} />
                <View style={{ width: 24, height: 24, backgroundColor: c.secondary }} />
              </View>
            </Option>
          ))}
        </View>
      </Card>
      <Card title="Herb">
        <View
          accessibilityRole="radiogroup"
          style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
        >
          {data.crests.map((c) => (
            <Option
              key={c.id}
              label={c.label}
              selected={c.id === crest?.id}
              onPress={() => setCrestId(c.id)}
            >
              <Crest id={c.id} size={40} />
            </Option>
          ))}
        </View>
      </Card>
      <Button
        kind="secondary"
        label="Konto i wylogowanie"
        onPress={() => router.push('/account')}
      />
    </Page>
  );
}
