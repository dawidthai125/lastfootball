import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { openPanel, type PanelName } from '@/lib/open-panel';
import { Body, Heading, Page } from '@/ui/kit';
import { color, space, TAB_EDGES } from '@/ui/theme';

type Link = {
  readonly title: string;
  readonly text: string;
  readonly icon: ComponentProps<typeof Ionicons>['name'];
} & (
  | { readonly panel: PanelName }
  | {
      readonly href: '/tactics' | '/look' | '/training' | '/shop' | '/hidden-clubs' | '/account';
    }
);

const GROUPS: readonly { readonly title: string; readonly links: readonly Link[] }[] = [
  {
    title: 'Drużyna',
    links: [
      {
        href: '/tactics',
        title: 'Taktyka',
        text: 'Ustawienie, nastawienie, role',
        icon: 'grid-outline',
      },
      {
        href: '/training',
        title: 'Trening',
        text: 'Jeden trening dziennie',
        icon: 'barbell-outline',
      },
      {
        panel: 'start',
        title: 'Co teraz',
        text: 'Pierwsze kroki, wyzwania, zaproszenia',
        icon: 'flag-outline',
      },
      {
        panel: 'season',
        title: 'Decyzje',
        text: 'Szatnia, powołania, nowy sezon',
        icon: 'checkbox-outline',
      },
      {
        panel: 'report',
        title: 'Statystyki',
        text: 'Forma i liczby drużyny',
        icon: 'stats-chart-outline',
      },
    ],
  },
  {
    title: 'Kadra',
    links: [
      {
        panel: 'transfers',
        title: 'Transfery',
        text: 'Kupno, oferty, licytacje, wypożyczenia',
        icon: 'swap-horizontal-outline',
      },
      {
        panel: 'scouting',
        title: 'Skauting',
        text: 'Raporty i obserwowani',
        icon: 'search-outline',
      },
      {
        panel: 'academy',
        title: 'Akademia',
        text: 'Juniorzy i nabór',
        icon: 'school-outline',
      },
      {
        panel: 'staff',
        title: 'Sztab',
        text: 'Trener, asystent, fizjoterapeuta',
        icon: 'people-outline',
      },
    ],
  },
  {
    title: 'Klub',
    links: [
      {
        panel: 'stadium',
        title: 'Stadion',
        text: 'Rozbudowa obiektu',
        icon: 'business-outline',
      },
      { panel: 'finance', title: 'Finanse', text: 'Wpływy i wydatki', icon: 'wallet-outline' },
      {
        panel: 'sponsors',
        title: 'Sponsorzy',
        text: 'Umowy i premie',
        icon: 'ribbon-outline',
      },
      { panel: 'board', title: 'Zarząd', text: 'Cele i nagrody', icon: 'briefcase-outline' },
      {
        href: '/look',
        title: 'Wygląd klubu',
        text: 'Barwy, herb i stroje',
        icon: 'shirt-outline',
      },
    ],
  },
  {
    title: 'Konto',
    links: [
      {
        href: '/shop',
        title: 'Sklep',
        text: 'Dodatki, które nie dają przewagi w meczach',
        icon: 'cart-outline',
      },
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
    ],
  },
];

export default function MoreScreen() {
  return (
    <Page edges={TAB_EDGES}>
      {GROUPS.map((group) => (
        <View key={group.title} style={{ gap: space.sm }}>
          <Heading style={{ fontSize: 18 }}>{group.title}</Heading>
          {group.links.map((link) => (
            <Pressable
              key={link.title}
              accessibilityRole="link"
              accessibilityLabel={`${link.title}. ${link.text}`}
              onPress={() => ('panel' in link ? openPanel(link.panel) : router.push(link.href))}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name={link.icon} size={24} color={color.gold} />
              <View style={{ flex: 1 }}>
                <Body bold tone="text">
                  {link.title}
                </Body>
                <Body small tone="muted">
                  {link.text}
                </Body>
              </View>
              <Ionicons name="chevron-forward" size={20} color={color.muted} />
            </Pressable>
          ))}
        </View>
      ))}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 12,
    backgroundColor: color.panel,
  },
});
