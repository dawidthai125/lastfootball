import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { api, useAction, useLoad } from '@/lib/game';
import type { ActionAnswer, Tactic, Tactics } from '@/lib/types';
import {
  Body,
  Button,
  Card,
  Chip,
  Chips,
  Failure,
  Field,
  Loading,
  Notice,
  Option,
  Page,
} from '@/ui/kit';
import { Pitch } from '@/ui/pitch';
import { color, font, space } from '@/ui/theme';

const same = (a: Tactic, b: Tactic) =>
  a.formation === b.formation &&
  a.mentality === b.mentality &&
  JSON.stringify(Object.entries(a.roles).sort()) === JSON.stringify(Object.entries(b.roles).sort());

const surname = (name: string) => name.split(' ').at(-1) ?? name;

export default function TacticsScreen() {
  const { data, error, reload } = useLoad<Tactics>('/tactics');
  const { busy, error: problem, run } = useAction();
  const [draft, setDraft] = useState<Tactic | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    if (data) setDraft((now) => now ?? data.current);
  }, [data]);

  if (!data || !draft) {
    return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;
  }
  const shape = data.formations.find((f) => f.code === draft.formation) ?? data.formations[0];
  const slots = shape?.slots ?? [];
  const slot = slots.find((s) => s.playerId === chosen);
  const player = data.starters.find((p) => p.id === chosen);
  const change = (part: Partial<Tactic>) => {
    setDone(null);
    setDraft({ ...draft, ...part });
  };
  const send = (fields: Record<string, string>) =>
    void run(async () => {
      setDone(null);
      const answer = await api.post<ActionAnswer>('/actions/tactic', fields);
      setDone(answer.message);
      await reload();
    });
  const dutyOf = (playerId: string) => data.duties.find((d) => d.id === draft.roles[playerId]);
  const setDuty = (playerId: string, duty: string | null) => {
    const roles = { ...draft.roles };
    if (duty) roles[playerId] = duty;
    else delete roles[playerId];
    change({ roles });
  };
  const changed = !same(draft, data.current);

  return (
    <Page
      footer={
        changed || done || problem ? (
          <>
            <Notice text={problem ?? done} tone={problem ? 'danger' : 'ok'} />
            {changed ? (
              <Button
                label="Zapisz taktykę"
                busy={busy}
                onPress={() => send({ intent: 'save', tactic: JSON.stringify(draft) })}
              />
            ) : null}
          </>
        ) : undefined
      }
    >
      <Notice text={error} />
      <Body tone="muted">
        Drużyna zaczyna tak każdy mecz. W trakcie możesz wydać inne polecenia.
      </Body>
      <Card title="Ustawienie">
        <Chips>
          {data.formations.map((f) => (
            <Chip
              key={f.code}
              label={f.code}
              selected={f.code === draft.formation}
              onPress={() => change({ formation: f.code })}
            />
          ))}
        </Chips>
        <Pitch tall>
          {slots.map((s) => {
            const who = data.starters.find((p) => p.id === s.playerId);
            if (!who) return null;
            const duty = dutyOf(who.id);
            const works = duty?.roles.includes(s.role) === true;
            return (
              <Pressable
                key={s.playerId}
                accessibilityRole="button"
                accessibilityLabel={`${who.name}, ${s.label}${s.outOfPosition ? ', nie na swojej pozycji' : ''}${works ? `, ${duty.name}` : ''}`}
                accessibilityState={{ selected: who.id === chosen }}
                onPress={() => setChosen((now) => (now === who.id ? null : who.id))}
                style={[styles.spot, { left: `${s.left}%`, top: `${6 + s.top * 0.84}%` }]}
              >
                <View
                  style={[
                    styles.dot,
                    s.outOfPosition && { borderColor: color.danger },
                    who.id === chosen && styles.dotOn,
                  ]}
                >
                  <Text
                    maxFontSizeMultiplier={1.2}
                    style={[styles.number, who.id === chosen && { color: color.onGold }]}
                  >
                    {who.number}
                  </Text>
                </View>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.name}>
                  {surname(who.name)}
                </Text>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.role}>
                  {works ? duty.name : s.label}
                </Text>
              </Pressable>
            );
          })}
        </Pitch>
        {slots.some((s) => s.outOfPosition) ? (
          <Body small tone="warn">
            Czerwona obwódka: zawodnik nie gra na swojej pozycji i jest słabszy.
          </Body>
        ) : null}
        <Body small tone="muted">
          Dotknij zawodnika, żeby dać mu rolę. Jedenastkę zmienisz w składzie.
        </Body>
      </Card>
      {slot && player ? (
        <Card title={`Rola: ${player.name}`}>
          <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
            <Option
              label="Bez roli"
              description={`Gra zwykle jako ${slot.label}`}
              selected={dutyOf(player.id)?.roles.includes(slot.role) !== true}
              onPress={() => setDuty(player.id, null)}
            />
            {data.duties
              .filter((duty) => duty.roles.includes(slot.role))
              .map((duty) => (
                <Option
                  key={duty.id}
                  label={duty.name}
                  description={duty.note}
                  selected={draft.roles[player.id] === duty.id}
                  onPress={() => setDuty(player.id, duty.id)}
                />
              ))}
          </View>
        </Card>
      ) : null}
      <Card title="Nastawienie">
        <Chips>
          {data.mentalities.map((m) => (
            <Chip
              key={m.value}
              label={m.label}
              selected={m.value === draft.mentality}
              onPress={() => change({ mentality: m.value })}
            />
          ))}
        </Chips>
      </Card>
      <Card title={`Zapisane taktyki (${data.saved.length} z ${data.slots})`}>
        {data.saved.map((item) => (
          <View key={item.name} style={{ gap: space.sm }}>
            <Body bold tone="text">
              {item.name} · {item.tactic.formation}
            </Body>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <Button
                  kind="secondary"
                  label="Wczytaj"
                  disabled={busy}
                  onPress={() => change(item.tactic)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  kind="danger"
                  label="Usuń"
                  disabled={busy}
                  onPress={() => send({ intent: 'delete', name: item.name })}
                />
              </View>
            </View>
          </View>
        ))}
        <Field
          label="Nazwa nowej taktyki"
          value={name}
          onChangeText={setName}
          maxLength={data.nameMax}
        />
        <Button
          kind="secondary"
          label="Zapisz pod tą nazwą"
          disabled={busy || !name.trim()}
          onPress={() => {
            send({ intent: 'store', tactic: JSON.stringify(draft), name: name.trim() });
            setName('');
          }}
        />
      </Card>
      <Button
        kind="secondary"
        label="Przejdź do składu"
        onPress={() => router.dismissTo('/squad')}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  spot: { position: 'absolute', width: 68, marginLeft: -34, marginTop: -24, alignItems: 'center' },
  dot: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: color.gold,
    backgroundColor: color.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: { backgroundColor: color.gold },
  number: { color: color.text, fontFamily: font.heading, fontSize: 14 },
  name: { color: color.text, fontFamily: font.bold, fontSize: 12 },
  role: { color: color.secondary, fontFamily: font.body, fontSize: 11 },
});
