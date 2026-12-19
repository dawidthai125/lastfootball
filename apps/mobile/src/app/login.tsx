import { openBrowserAsync } from 'expo-web-browser';
import { useRef, useState, type ComponentRef } from 'react';
import { View, type TextInput } from 'react-native';

import { SITE_URL } from '@/lib/config';
import { useAction, useGame } from '@/lib/game';
import { Body, Button, Crest, Field, Heading, Notice, Page } from '@/ui/kit';
import { useKeyboardOpen } from '@/ui/keyboard';

export default function Login() {
  const { signIn } = useGame();
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);
  // Without the crest both fields and the button fit above the keyboard.
  const typing = useKeyboardOpen();
  const submit = () => void run(() => signIn(email.trim(), password));

  return (
    <Page edges={['top', 'left', 'right', 'bottom']}>
      <View style={{ alignItems: 'center', gap: 8, paddingVertical: typing ? 0 : 24 }}>
        {typing ? null : <Crest id="DEFAULT" size={88} />}
        <Heading>Last Football</Heading>
        <Body tone="muted" style={{ textAlign: 'center' }}>
          Zaloguj się tym samym kontem co na stronie.
        </Body>
      </View>
      <Field
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordField.current?.focus()}
      />
      <Field
        ref={passwordField}
        label="Hasło"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Notice text={error} />
      <Button
        label="Zaloguj się"
        onPress={submit}
        busy={busy}
        disabled={!email.trim() || !password}
      />
      <Button
        kind="secondary"
        label="Załóż konto na stronie"
        onPress={() => void openBrowserAsync(`${SITE_URL}/register`)}
      />
      <Button
        kind="secondary"
        label="Nie pamiętam hasła"
        onPress={() => void openBrowserAsync(`${SITE_URL}/forgot-password`)}
      />
    </Page>
  );
}
