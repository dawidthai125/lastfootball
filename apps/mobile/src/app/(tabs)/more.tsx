import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Body, Page } from '@/ui/kit';
import { color, space, TAB_EDGES } from '@/ui/theme';

const LINKS: readonly {
  readonly href: '/training' | '/shop' | '/hidden-clubs' | '/account';
  readonly title: string;
  readonly text: string;
  readonly icon: ComponentProps<typeof Ionicons>['name'];
}[] = [
  {
    href: '/training',
    title: 'Trening',
    text: 'Jeden trening dziennie',
    icon: 'barbell-outline',
  },
  { href: '/shop', title: 'Sklep', text: 'Dodatki, które nie zmieniają gry', icon: 'cart-outline' },
  {
    href: '/hidden-clubs',
    title: 'Ukryte kluby',
    text: 'Kluby graczy, których nazw nie chcesz widzieć',
    icon: 'eye-off-outline',
  },
  {
    href: '/account',
    title: 'Konto',
    text: 'Wylogowanie, regulamin, usunięcie konta',
    icon: 'person-outline',
  },
];

export default function MoreScreen() {
  return (
    <Page edges={TAB_EDGES}>
      {LINKS.map(({ href, title, text, icon }) => (
        <Pressable
          key={href}
          accessibilityRole="link"
          accessibilityLabel={`${title}. ${text}`}
          onPress={() => router.push(href)}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name={icon} size={26} color={color.gold} />
          <View style={{ flex: 1 }}>
            <Body bold tone="text">
              {title}
            </Body>
            <Body small tone="muted">
              {text}
            </Body>
          </View>
          <Ionicons name="chevron-forward" size={20} color={color.muted} />
        </Pressable>
      ))}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 12,
    backgroundColor: color.panel,
  },
});
