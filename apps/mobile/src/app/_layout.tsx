import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { SourceSans3_400Regular } from '@expo-google-fonts/source-sans-3/400Regular';
import { SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3/600SemiBold';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { api, GameProvider, useGame } from '@/lib/game';
import { ShopProvider } from '@/shop/provider';
import { Button, Failure, Loading } from '@/ui/kit';
import { color, font, space } from '@/ui/theme';

void SplashScreen.preventAutoHideAsync();

export const unstable_settings = { initialRouteName: 'index' };

const THEME = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: color.bg,
    card: color.raised,
    border: color.border,
    text: color.text,
    primary: color.gold,
  },
};

export default function RootLayout() {
  const [loaded, failed] = useFonts({
    Archivo_700Bold,
    SourceSans3_400Regular,
    SourceSans3_600SemiBold,
  });
  const ready = loaded || failed !== null;
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);
  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider value={THEME}>
        <StatusBar style="light" />
        <GameProvider>
          <Screens />
        </GameProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/** Route names, not links: the router then swaps a closed screen within the same render. */
const HOME = { create_club: 'create-club', first_match: 'first-match', ready: '(tabs)' } as const;

/** Which screens exist depends on the account, so no link can open a screen too early. */
function Screens() {
  const { status, me, error, refresh } = useGame();
  if (status === 'starting') return <Loading />;
  if (status === 'signed_in' && !me) {
    if (!error) return <Loading />;
    return (
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <Failure text={error} onRetry={() => void refresh()} />
        <View style={{ padding: space.xl }}>
          <Button kind="secondary" label="Wyloguj się" onPress={() => void api.signOut()} />
        </View>
      </View>
    );
  }
  const step = status === 'signed_in' ? me?.step : undefined;
  const home = step ? HOME[step] : 'login';
  const stack = (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: color.raised },
        headerTintColor: color.text,
        headerTitleStyle: { fontFamily: font.heading },
        headerBackTitle: 'Wróć',
        contentStyle: { backgroundColor: color.bg },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Protected redirectTo={home} guard={step === 'ready'}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="match/[id]" options={{ title: 'Mecz' }} />
        <Stack.Screen name="panel/[name]" options={{ title: '' }} />
        <Stack.Screen name="tactics" options={{ title: 'Taktyka' }} />
        <Stack.Screen name="look" options={{ title: 'Wygląd klubu' }} />
        <Stack.Screen name="rival/[id]" options={{ title: 'Klub rywala' }} />
        <Stack.Screen name="hidden-clubs" options={{ title: 'Ukryte kluby' }} />
        <Stack.Screen name="training" options={{ title: 'Trening' }} />
        <Stack.Screen name="shop" options={{ title: 'Sklep' }} />
      </Stack.Protected>
      <Stack.Protected redirectTo={home} guard={step === 'create_club'}>
        <Stack.Screen name="create-club" options={{ title: 'Twój klub' }} />
      </Stack.Protected>
      <Stack.Protected redirectTo={home} guard={step === 'first_match'}>
        <Stack.Screen name="first-match" options={{ title: 'Pierwszy mecz' }} />
      </Stack.Protected>
      <Stack.Protected redirectTo={home} guard={step === 'first_match' || step === 'ready'}>
        <Stack.Screen name="live/[id]" options={{ title: 'Mecz na żywo' }} />
      </Stack.Protected>
      <Stack.Protected redirectTo={home} guard={step !== undefined}>
        <Stack.Screen name="account" options={{ title: 'Konto' }} />
      </Stack.Protected>
      <Stack.Protected redirectTo={home} guard={status === 'signed_out'}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
  return step === 'ready' ? <ShopProvider>{stack}</ShopProvider> : stack;
}
