import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { api, useAction } from '@/lib/game';
import { openPanel } from '@/lib/open-panel';
import type { ActionAnswer, PanelAction, PanelItem, PanelSection } from '@/lib/types';
import { Bar, Body, Button, Card, Chip, Chips, Fact, Field, Notice } from '@/ui/kit';
import { color, space, TOUCH } from '@/ui/theme';

/** Long lists open in parts, so the page stays quick. */
const PART = 25;
/** In a short list all buttons are visible at once. */
const SHORT = 3;

export type Doing = {
  readonly busy: boolean;
  readonly act: (action: PanelAction, value?: string) => void;
};

/** Does what the buttons of the server say. `after` reads the screen again. */
export function usePanelActions(after: () => Promise<unknown>) {
  const { busy, error: problem, run } = useAction();
  const [answer, setAnswer] = useState<ActionAnswer | null>(null);
  const act: Doing['act'] = (action, value) =>
    void run(async () => {
      setAnswer(null);
      const fields =
        action.ask && value !== undefined
          ? { ...action.fields, [action.ask.field]: value.trim() }
          : action.fields;
      try {
        setAnswer(
          await api.post<ActionAnswer>(`/actions/${action.name}`, fields, { timeoutMs: 60_000 }),
        );
      } finally {
        // Also after a lost answer: the server may have done it.
        await after();
      }
    });
  const doing: Doing = { busy, act };
  const spoken = problem ?? answer?.message ?? null;
  const reply = spoken ? (
    <>
      <Notice text={spoken} tone={problem ? 'danger' : answer?.next ? 'gold' : 'ok'} />
      {problem ? null : <Actions actions={answer?.next?.actions ?? []} doing={doing} />}
      {answer?.next && !problem ? (
        <Button kind="secondary" label="Zamknij" disabled={busy} onPress={() => setAnswer(null)} />
      ) : null}
    </>
  ) : undefined;
  return { doing, reply };
}

/** `part`: how many things with buttons are shown before "show more". */
export function Sections({
  sections,
  doing,
  part = PART,
}: {
  readonly sections: readonly PanelSection[];
  readonly doing: Doing;
  readonly part?: number;
}) {
  return sections.map((section, index) => (
    <Section key={`${section.title ?? ''}${index}`} section={section} doing={doing} part={part} />
  ));
}

/** Pages that a line can open. A name from a newer server is skipped. */
const PAGES: Readonly<Record<string, () => void>> = {
  match: () => router.navigate('/matches'),
  training: () => router.push('/training'),
  academy: () => openPanel('academy'),
};

const send = ({ message, url }: NonNullable<PanelSection['share']>) =>
  // Android has no separate field for the address.
  void Share.share({ message: `${message} ${url}` }).catch(() => undefined);

function Section({ section, doing, part }: { section: PanelSection; doing: Doing; part: number }) {
  const items = section.items ?? [];
  const { share } = section;
  const [shown, setShown] = useState(items.some((item) => item.actions?.length) ? part : PART);
  const text = share ? section.text?.replace(share.url, '').trim() : section.text;
  return (
    <Card title={section.title}>
      {text ? <Body>{text}</Body> : null}
      {section.facts?.map(([label, value]) => (
        <Fact key={label} label={label} value={value} />
      ))}
      {section.bars?.map((bar) => (
        <Bar key={bar.label} label={bar.label} value={bar.value} />
      ))}
      {items.length === 0 && section.empty ? <Body tone="muted">{section.empty}</Body> : null}
      {items.slice(0, shown).map((item) => (
        <Item key={item.id} item={item} doing={doing} always={items.length <= SHORT} />
      ))}
      {items.length > shown ? (
        <Button
          kind="secondary"
          label={`Pokaż więcej (${items.length - shown})`}
          onPress={() => setShown((count) => count + PART)}
        />
      ) : null}
      <Actions actions={section.actions ?? []} doing={doing} />
      {share ? <Button kind="secondary" label={share.label} onPress={() => send(share)} /> : null}
    </Card>
  );
}

function Item({ item, doing, always }: { item: PanelItem; doing: Doing; always: boolean }) {
  const [open, setOpen] = useState(false);
  const { playerId } = item;
  const actions = item.actions ?? [];
  const goTo = item.page ? PAGES[item.page] : undefined;
  const folds = !always && (actions.length > 0 || playerId !== undefined);
  const unfolded = always || open;
  return (
    <View style={styles.item}>
      <Pressable
        accessibilityRole={folds ? 'button' : 'text'}
        accessibilityLabel={[item.title, item.detail, item.badge].filter(Boolean).join('. ')}
        accessibilityState={folds ? { expanded: open } : undefined}
        disabled={!folds}
        onPress={() => setOpen((now) => !now)}
        style={({ pressed }) => [styles.line, pressed && { opacity: 0.6 }]}
      >
        <View style={{ flex: 1 }}>
          <Body bold tone="text">
            {item.title}
          </Body>
          {item.detail ? (
            <Body small tone="muted">
              {item.detail}
            </Body>
          ) : null}
        </View>
        {item.badge ? (
          <Body bold small tone="gold" style={styles.badge}>
            {item.badge}
          </Body>
        ) : null}
        {folds ? (
          <Ionicons
            name={open ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={color.muted}
            importantForAccessibility="no"
          />
        ) : null}
      </Pressable>
      {goTo ? <Button label="Przejdź" onPress={goTo} /> : null}
      {unfolded ? (
        <>
          <Actions actions={actions} doing={doing} />
          {playerId ? (
            <Button
              kind="secondary"
              label="Karta zawodnika"
              onPress={() => openPanel('player', playerId)}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** Buttons. One that needs a number or a confirmation first opens a small form under them. */
function Actions({ actions, doing }: { actions: readonly PanelAction[]; doing: Doing }) {
  const [open, setOpen] = useState<string | null>(null);
  const [value, setValue] = useState('');
  if (actions.length === 0) return null;
  const key = (action: PanelAction) => `${action.label}|${JSON.stringify(action.fields)}`;
  const asked = actions.find((action) => key(action) === open && !action.disabled);
  const press = (action: PanelAction) => {
    if (!action.ask && !action.confirm) return doing.act(action);
    setValue(action.ask?.initial ?? '');
    setOpen((now) => (now === key(action) ? null : key(action)));
  };
  return (
    <View style={{ gap: space.sm }}>
      {actions.length > SHORT ? (
        <Chips>
          {actions.map((action) => (
            <Chip
              key={key(action)}
              label={action.label}
              selected={action === asked}
              disabled={action.disabled === true || doing.busy}
              onPress={() => press(action)}
            />
          ))}
        </Chips>
      ) : (
        actions.map((action) => (
          <Button
            key={key(action)}
            kind={action.kind ?? 'secondary'}
            label={action.label}
            disabled={action.disabled === true || doing.busy}
            onPress={() => press(action)}
          />
        ))
      )}
      {asked ? (
        <View style={styles.ask}>
          {asked.confirm ? <Body tone="text">{asked.confirm}</Body> : null}
          {asked.ask ? (
            <Field
              label={asked.ask.label}
              hint={asked.ask.hint}
              value={value}
              onChangeText={setValue}
              keyboardType="number-pad"
              inputMode="numeric"
            />
          ) : null}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button kind="secondary" label="Anuluj" onPress={() => setOpen(null)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                kind={asked.kind === 'danger' ? 'danger' : 'primary'}
                label="Potwierdź"
                busy={doing.busy}
                disabled={asked.ask !== undefined && value.trim() === ''}
                onPress={() => {
                  doing.act(asked, asked.ask ? value : undefined);
                  setOpen(null);
                }}
              />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    gap: space.sm,
    paddingBottom: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  line: { minHeight: TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: { maxWidth: '45%', textAlign: 'right' },
  ask: {
    gap: space.md,
    padding: space.md,
    borderWidth: 1,
    borderColor: color.gold,
    borderRadius: 10,
    backgroundColor: color.inset,
  },
});
