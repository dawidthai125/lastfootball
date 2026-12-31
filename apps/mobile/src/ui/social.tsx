import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { PROVIDER_NAME } from '@/lib/social';
import type { SocialProvider } from '@/lib/types';
import { font, space, TOUCH } from '@/ui/theme';

const LOGO: Record<SocialProvider, string> = {
  apple:
    '<svg viewBox="0 0 24 24"><path fill="#000" d="M17.05 12.54c-.03-2.85 2.33-4.22 2.43-4.29-1.32-1.94-3.38-2.2-4.12-2.23-1.75-.18-3.42 1.03-4.31 1.03-.89 0-2.26-1.01-3.72-.98-1.91.03-3.67 1.11-4.66 2.82-1.99 3.45-.51 8.55 1.43 11.35.95 1.37 2.08 2.91 3.56 2.85 1.43-.06 1.97-.92 3.7-.92 1.72 0 2.21.92 3.72.89 1.54-.03 2.51-1.4 3.45-2.77 1.09-1.59 1.54-3.13 1.56-3.21-.03-.02-3-1.15-3.04-4.54zM14.21 4.17c.79-.95 1.32-2.28 1.17-3.6-1.13.05-2.5.76-3.32 1.71-.73.84-1.37 2.19-1.2 3.48 1.27.1 2.56-.64 3.35-1.59z"/></svg>',
  google:
    '<svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>',
};

/** Colours and logos follow the button rules of Apple and Google. */
export function SocialButton({
  provider,
  onPress,
  disabled,
}: {
  provider: SocialProvider;
  onPress: () => void;
  disabled: boolean;
}) {
  const label = `Kontynuuj przez ${PROVIDER_NAME[provider]}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, (pressed || disabled) && { opacity: 0.55 }]}
    >
      <View accessible={false}>
        <SvgXml xml={LOGO[provider]} width={20} height={20} />
      </View>
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH,
    borderRadius: 10,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
  },
  text: { color: '#1f1f1f', fontFamily: font.bold, fontSize: 16 },
});
