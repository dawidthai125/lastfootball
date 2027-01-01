import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { api, useAction, useGame, useLoad } from '@/lib/game';
import type { ActionAnswer, Look } from '@/lib/types';
import { Body, Button, Card, Crest, Failure, Loading, Notice, Page } from '@/ui/kit';
import { color, space } from '@/ui/theme';

type Choice = Look['current'];

/** Colours, crest and shirt. What is in a pack of the shop can be seen, but not saved. */
export default function LookScreen() {
  const [choice, setChoice] = useState<Partial<Choice>>({});
  const colors = choice.colors ?? 'current';
  const { data, error, reload } = useLoad<Look>(`/club/look?colors=${encodeURIComponent(colors)}`);
  const { refresh } = useGame();
  const { busy, error: problem, run } = useAction();
  const [done, setDone] = useState<string | null>(null);
  if (!data) return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;

  const now: Choice = { ...data.current, ...choice, colors };
  const changed =
    now.colors !== 'current' || now.crest !== data.current.crest || now.kit !== data.current.kit;
  const locked = [
    data.colors.find((c) => c.id === now.colors),
    data.crests.find((c) => c.id === now.crest),
    data.kits.find((k) => k.id === now.kit),
  ].some((item) => item?.locked === true);
  const pick = (part: Partial<Choice>) => {
    setDone(null);
    setChoice((before) => ({ ...before, ...part }));
  };
  const crest = data.crests.find((c) => c.id === now.crest);
  const kit = data.kits.find((k) => k.id === now.kit);

  return (
    <Page
      footer={
        changed || done || problem ? (
          <>
            <Notice text={problem ?? done} tone={problem ? 'danger' : 'ok'} />
            {changed && locked ? (
              <>
                <Body small tone="muted">
                  Ten wygląd jest w paczce ze sklepu. Możesz go tu obejrzeć za darmo.
                </Body>
                <Button label="Otwórz sklep" onPress={() => router.push('/shop')} />
              </>
            ) : changed ? (
              <Button
                label="Zapisz wygląd"
                busy={busy}
                onPress={() =>
                  void run(async () => {
                    const answer = await api.post<ActionAnswer>('/actions/look', now);
                    setDone(answer.message);
                    setChoice({});
                    await Promise.all([reload(), refresh()]);
                  })
                }
              />
            ) : null}
          </>
        ) : undefined
      }
    >
      <Notice text={error} />
      <View style={styles.preview}>
        <Crest id={now.crest} drawn={crest?.svg ?? null} size={112} />
        {kit ? <SvgXml xml={kit.svg} width={112} height={112} /> : null}
      </View>
      <Card title="Barwy">
        <View style={styles.grid}>
          {data.colors.map((c) => (
            <Tile
              key={c.id}
              label={c.label}
              locked={c.locked}
              selected={c.id === now.colors}
              onPress={() => pick({ colors: c.id })}
            >
              <View style={styles.swatch}>
                <View style={{ flex: 1, backgroundColor: c.primary }} />
                <View style={{ flex: 1, backgroundColor: c.secondary }} />
              </View>
            </Tile>
          ))}
        </View>
      </Card>
      <Card title="Herb">
        <View style={styles.grid}>
          {data.crests.map((c) => (
            <Tile
              key={c.id}
              label={c.label}
              locked={c.locked}
              selected={c.id === now.crest}
              onPress={() => pick({ crest: c.id })}
            >
              <Crest id={c.id} drawn={c.svg} size={52} />
            </Tile>
          ))}
        </View>
      </Card>
      <Card title="Stroje">
        <View style={styles.grid}>
          {data.kits.map((k) => (
            <Tile
              key={k.id}
              label={k.label}
              locked={k.locked}
              selected={k.id === now.kit}
              onPress={() => pick({ kit: k.id })}
            >
              <SvgXml xml={k.svg} width={52} height={52} />
            </Tile>
          ))}
        </View>
      </Card>
    </Page>
  );
}

function Tile({
  label,
  locked,
  selected,
  onPress,
  children,
}: {
  label: string;
  locked: boolean;
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={locked ? `${label}, w paczce ze sklepu` : label}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      style={[styles.tile, selected && { borderColor: color.gold }]}
    >
      {children}
      <Body small tone={selected ? 'gold' : 'text'} style={{ textAlign: 'center' }}>
        {label}
      </Body>
      {locked ? (
        <Body small tone="muted">
          w paczce
        </Body>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', justifyContent: 'center', gap: space.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    flexGrow: 1,
    flexBasis: 92,
    maxWidth: 140,
    alignItems: 'center',
    gap: space.xs,
    padding: space.sm,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 10,
    backgroundColor: color.inset,
  },
  swatch: {
    flexDirection: 'row',
    width: 52,
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: color.border,
    overflow: 'hidden',
  },
});
