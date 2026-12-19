import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';

import { color, font } from '@/ui/theme';

const TABS: readonly {
  readonly name: string;
  readonly title: string;
  readonly icon: ComponentProps<typeof Ionicons>['name'];
}[] = [
  { name: 'club', title: 'Klub', icon: 'shield-outline' },
  { name: 'squad', title: 'Skład', icon: 'people-outline' },
  { name: 'matches', title: 'Mecze', icon: 'football-outline' },
  { name: 'table', title: 'Tabela', icon: 'list-outline' },
  { name: 'more', title: 'Więcej', icon: 'menu-outline' },
];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: color.raised },
        headerTitleStyle: { fontFamily: font.heading, color: color.text },
        tabBarStyle: { backgroundColor: color.raised, borderTopColor: color.border },
        tabBarIconStyle: { height: 24 },
        tabBarLabelStyle: { fontFamily: font.bold, fontSize: 11, lineHeight: 15 },
        tabBarActiveTintColor: color.gold,
        tabBarInactiveTintColor: color.muted,
        sceneStyle: { backgroundColor: color.bg },
      }}
    >
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color: tint }) => (
              <Ionicons name={icon} size={22} color={tint as string} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
