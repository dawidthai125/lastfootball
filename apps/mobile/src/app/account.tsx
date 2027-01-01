import { openBrowserAsync } from 'expo-web-browser';
import { useRef, useState, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';

import { SITE_URL } from '@/lib/config';
import { api, useAction, useGame } from '@/lib/game';
import { askProvider, PROVIDER_NAME } from '@/lib/social';
import { Body, Button, Card, Fact, Field, Notice, Page } from '@/ui/kit';

const WORD = 'USUŃ';

export default function AccountScreen() {
  const { me } = useGame();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const confirmField = useRef<ComponentRef<typeof TextInput>>(null);
  const [confirm, setConfirm] = useState('');
  const typed = confirm.trim().toUpperCase() === WORD;

  return (
    <Page>
      <Card title="Konto">
        <Fact label="E-mail" value={me?.email ?? '–'} />
        <Button kind="secondary" label="Wyloguj się" onPress={() => void api.signOut()} />
      </Card>
      <Card title="Zasady">
        <Button
          kind="secondary"
          label="Regulamin"
          onPress={() => void openBrowserAsync(`${SITE_URL}/regulamin`)}
        />
        <Button
          kind="secondary"
          label="Polityka prywatności"
          onPress={() => void openBrowserAsync(`${SITE_URL}/prywatnosc`)}
        />
      </Card>
      <Card title="Usunięcie konta">
        <Body>
          Usuwa konto i klub na zawsze, także na stronie. Tego nie można cofnąć. Zwrot za zakupy
          załatwia Apple lub Google.
        </Body>
        {open ? (
          <>
            <Field
              label="Hasło"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => confirmField.current?.focus()}
            />
            <Field
              ref={confirmField}
              label={`Wpisz słowo ${WORD}`}
              value={confirm}
              onChangeText={setConfirm}
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
              textContentType="none"
            />
            <Notice text={error} />
            <Button
              kind="danger"
              label="Usuń konto na zawsze"
              busy={busy}
              disabled={!password || !typed}
              onPress={() =>
                void run(async () => {
                  await api.del('/account', { password, confirm });
                  await api.forget();
                })
              }
            />
            {(me?.linked ?? []).map((provider) => (
              <Button
                key={provider}
                kind="danger"
                label={`Bez hasła: usuń przez ${PROVIDER_NAME[provider]}`}
                disabled={busy || !typed}
                onPress={() =>
                  void run(async () => {
                    const proof = await askProvider(provider, 'delete');
                    if (!proof) return;
                    await api.del('/account', { ...proof, confirm });
                    await api.forget();
                  })
                }
              />
            ))}
            <Button
              kind="secondary"
              label="Anuluj"
              disabled={busy}
              onPress={() => setOpen(false)}
            />
          </>
        ) : (
          <Button kind="danger" label="Chcę usunąć konto" onPress={() => setOpen(true)} />
        )}
      </Card>
    </Page>
  );
}
