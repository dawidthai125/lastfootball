import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { playerNote } from '@/lib/format';
import { api, useAction, useLoad } from '@/lib/game';
import { canStart, LINEUP_SIZE, sameLineup, startersOf, toggleStarter } from '@/lib/lineup';
import { openPanel } from '@/lib/open-panel';
import type { Player, Squad } from '@/lib/types';
import { Body, Button, Failure, Loading, Notice } from '@/ui/kit';
import { color, columnWidth, font, space, TOUCH } from '@/ui/theme';

export default function SquadScreen() {
  const { data, error, loading, reload } = useLoad<Squad>('/squad');
  const { busy, error: saveError, run } = useAction();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const saved = useMemo(() => startersOf(data?.players ?? []), [data]);
  const base = useRef<ReadonlySet<string>>(new Set());

  useEffect(() => {
    // New data from the server replaces the choice only when nothing waits to be saved.
    const before = base.current;
    base.current = saved;
    setChosen((now) => (sameLineup(now, before) ? saved : now));
  }, [saved]);

  if (!data) return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;
  const changed = !sameLineup(chosen, saved);
  const sections = [
    { title: 'Jedenastka', data: data.players.filter((p) => saved.has(p.id)) },
    { title: 'Rezerwa', data: data.players.filter((p) => !saved.has(p.id)) },
  ].filter((section) => section.data.length > 0);

  return (
    <View style={{ flex: 1 }}>
      <SectionList
        sections={sections}
        extraData={chosen}
        keyExtractor={(player) => player.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ padding: space.lg, gap: space.sm }}
        refreshing={loading}
        onRefresh={() => void reload()}
        ListHeaderComponent={
          <View style={{ gap: space.sm }}>
            <Notice text={error} />
            {changed ? null : <Notice tone="warn" text={data.lineupProblem} />}
            <Body small tone="muted">
              Dotknij zawodnika, żeby dodać go do jedenastki albo z niej zdjąć. Ikona obok otwiera
              jego kartę: kontrakt, trening, sprzedaż.
            </Body>
            {changed ? null : (
              <>
                <Notice text={saveError} />
                <Button
                  kind="secondary"
                  label="Ustaw najlepszy skład"
                  busy={busy}
                  onPress={() =>
                    void run(async () => {
                      await api.post('/actions/lineup', { mode: 'best' });
                      await reload();
                    })
                  }
                />
              </>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Body bold tone="gold" accessibilityRole="header" style={{ marginTop: space.sm }}>
            {section.title}
          </Body>
        )}
        renderItem={({ item }) => (
          <PlayerRow
            player={item}
            on={chosen.has(item.id)}
            locked={!chosen.has(item.id) && (!canStart(item) || chosen.size >= LINEUP_SIZE)}
            onPress={() => setChosen((now) => toggleStarter(now, item))}
          />
        )}
      />
      {changed ? (
        <View style={styles.footer}>
          <Notice text={saveError} />
          <Body bold tone={chosen.size === LINEUP_SIZE ? 'ok' : 'warn'}>
            Wybrano {chosen.size} z {LINEUP_SIZE}
          </Body>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button
                kind="secondary"
                label="Cofnij"
                disabled={busy}
                onPress={() => setChosen(saved)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Zapisz skład"
                busy={busy}
                disabled={chosen.size !== LINEUP_SIZE}
                onPress={() =>
                  void run(async () => {
                    await api.put('/squad/lineup', { starterIds: [...chosen] });
                    await reload();
                  })
                }
              />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function PlayerRow({
  player,
  on,
  locked,
  onPress,
}: {
  player: Player;
  on: boolean;
  locked: boolean;
  onPress: () => void;
}) {
  const { fontScale, width } = useWindowDimensions();
  // Big text on a phone: the energy goes under the name, or names would break in the middle.
  const narrow = width / fontScale < 300;
  const energy = (
    <Body small tone={player.energy < 50 ? 'warn' : 'muted'}>
      energia {player.energy}
    </Body>
  );
  const note = playerNote(player);
  const row = (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on, disabled: locked }}
      aria-checked={on}
      accessibilityLabel={`${player.name}, ${player.position}, umiejętności ${player.skill}, energia ${player.energy}${note ? `, ${note}` : ''}`}
      disabled={locked}
      onPress={onPress}
      style={[styles.row, on && { borderColor: color.gold }, locked && !on && styles.locked]}
    >
      <Text style={[styles.position, { width: columnWidth(36, 24, fontScale) }]}>
        {player.position}
      </Text>
      <View style={{ flex: 1 }}>
        <Body bold tone="text">
          {player.name}
          {player.captain ? ' (K)' : ''}
        </Body>
        <Body small tone={note ? 'warn' : 'muted'}>
          {note ?? `${player.age} l. · nr ${player.shirtNumber}`}
        </Body>
        {narrow ? energy : null}
      </View>
      <View style={styles.numbers}>
        <Text style={styles.skill}>{player.skill}</Text>
        {narrow ? null : energy}
      </View>
      <Text style={[styles.mark, { color: on ? color.gold : color.border }]}>{on ? '●' : '○'}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      {row}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Karta zawodnika ${player.name}`}
        onPress={() => openPanel('player', player.id)}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.6 }]}
      >
        <Ionicons name="person-outline" size={20} color={color.gold} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 10,
    backgroundColor: color.panel,
  },
  row: {
    flex: 1,
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 10,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    backgroundColor: color.panel,
  },
  locked: { opacity: 0.6 },
  position: { color: color.gold, fontFamily: font.heading, fontSize: 14 },
  numbers: { alignItems: 'flex-end' },
  skill: { color: color.text, fontFamily: font.heading, fontSize: 18 },
  mark: { fontSize: 20 },
  footer: {
    gap: space.sm,
    padding: space.lg,
    borderTopWidth: 1,
    borderColor: color.border,
    backgroundColor: color.raised,
  },
});
