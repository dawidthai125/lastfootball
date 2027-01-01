import { openBrowserAsync } from 'expo-web-browser';
import { useRef, useState, type ComponentRef } from 'react';
import { useWindowDimensions, View, type TextInput } from 'react-native';

import { SITE_URL } from '@/lib/config';
import { useAction, useGame } from '@/lib/game';
import { useKept } from '@/lib/kept';
import { Body, Button, Crest, Field, Heading, Notice, Page } from '@/ui/kit';
import { lowAndWide, useKeyboardHeight } from '@/ui/keyboard';
import { SocialButton } from '@/ui/social';
import { space } from '@/ui/theme';

export default function Login() {
  const { signIn, signInWith } = useGame();
  const { busy, error, run } = useAction();
  const [email, setEmail] = useKept('login.email');
  const [password, setPassword] = useState('');
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);
  // Without the crest both fields and the button fit above the keyboard.
  const keyboard = useKeyboardHeight();
  const typing = keyboard !== null;
  const low = lowAndWide(keyboard, useWindowDimensions());
  const submit = () =>
    void run(async () => {
      await signIn(email.trim(), password);
      setEmail('');
    });

  return (
    <Page edges={['top', 'left', 'right', 'bottom']}>
      {low ? null : (
        <View style={{ alignItems: 'center', gap: 8, paddingVertical: typing ? 0 : 24 }}>
          {typing ? null : <Crest id="DEFAULT" size={88} />}
          <Heading>Last Football</Heading>
          <Body tone="muted" style={{ textAlign: 'center' }}>
            Zaloguj się tym samym kontem co na stronie. Nowe konto też założysz przez Apple lub
            Google.
          </Body>
        </View>
      )}
      {/* One native view in both layouts, so the field being typed in keeps the keyboard. */}
      <View collapsable={false} style={{ flexDirection: low ? 'row' : 'column', gap: space.lg }}>
        <Field
          style={low ? { flex: 1 } : null}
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
          style={low ? { flex: 1 } : null}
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
      </View>
      <Notice text={error} />
      <Button
        label="Zaloguj się"
        onPress={submit}
        busy={busy}
        disabled={!email.trim() || !password}
      />
      {/* Below the form: it stays in place when the keyboard comes and goes, so no tap meant for
          the form lands on it. */}
      <View style={{ gap: space.md }}>
        <Body tone="muted" style={{ textAlign: 'center' }}>
          albo jednym kliknięciem
        </Body>
        {(['apple', 'google'] as const).map((provider) => (
          <SocialButton
            key={provider}
            provider={provider}
            disabled={busy || typing}
            onPress={() => void run(() => signInWith(provider))}
          />
        ))}
      </View>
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
