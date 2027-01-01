import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { OUTCOME_LABEL, outcomeOf } from '@/lib/format';
import { api, useAction, useClub, useGame } from '@/lib/game';
import {
  breakFrame,
  canTalk,
  feedAt,
  minuteOf,
  periodAt,
  scoreAt,
  statsAt,
  substitutes,
  tickOf,
  type OnList,
} from '@/lib/live';
import type { Live, PlayResult } from '@/lib/types';
import {
  Body,
  Button,
  Card,
  Chip,
  Chips,
  Failure,
  Heading,
  Loading,
  Notice,
  Option,
  Page,
} from '@/ui/kit';
import { LivePitch } from '@/ui/live-pitch';
import { color, font, space } from '@/ui/theme';

/** One frame is a quarter of a minute of the match, shown for a second at the normal speed. */
const FRAME_MS = 1000;
const SPEEDS = [1, 2, 4] as const;
const SAVE_EVERY_MS = 15_000;
const WAIT = { timeoutMs: 70_000 };
const TABS = [
  { id: 'feed', label: 'Relacja' },
  { id: 'orders', label: 'Polecenia' },
  { id: 'subs', label: 'Zmiany' },
  { id: 'stats', label: 'Statystyki' },
] as const;
type Tab = (typeof TABS)[number]['id'];

export default function LiveScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const path = `/matches/${encodeURIComponent(id)}`;
  const { me } = useGame();
  const [live, setLive] = useState<Live | null>(null);
  const { error, run } = useAction();
  // The first match opened the club: the screens start anew and this one is no longer needed.
  const past = id === 'first' && me?.step === 'ready';
  const open = useCallback(
    () =>
      void run(async () => {
        setLive(await api.post<Live>(`${path}/live`, {}, WAIT));
      }),
    [path, run],
  );
  useEffect(() => {
    if (!past) open();
  }, [open, past]);
  if (past && !live) return <Redirect href="/club" />;
  if (!live) return error ? <Failure text={error} onRetry={open} /> : <Loading />;
  return <Playing key={id} path={path} first={id === 'first'} start={live} />;
}

function Playing({ path, first, start }: { path: string; first: boolean; start: Live }) {
  useKeepAwake('live', { suppressDeactivateWarnings: true });
  const club = useClub();
  const { refresh } = useGame();
  const [live, setLive] = useState(start);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [tab, setTab] = useState<Tab>('feed');
  const [result, setResult] = useState<PlayResult | null>(null);
  const order = useAction();
  const finish = useAction();
  const end = live.frames.length - 1;
  const frame = live.frames[index] ?? live.frames[end] ?? [];
  const tick = tickOf(frame);
  const over = index >= end;
  const moving = playing && !over && !order.busy;
  const halfTime = useMemo(() => breakFrame(live), [live]);

  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => {
      setIndex(index + 1);
      // The break waits for the manager: this is the time to talk to the team.
      if (index + 1 === halfTime && !live.watchOnly) {
        setPlaying(false);
        setTab('orders');
      }
    }, FRAME_MS / speed);
    return () => clearTimeout(timer);
  }, [moving, index, speed, halfTime, live.watchOnly]);

  // The server remembers how far the match is, so it can be resumed but not started again.
  const progress = useRef({ tick, log: live.log, saved: -1 });
  useEffect(() => {
    progress.current = { ...progress.current, tick, log: live.log };
  }, [tick, live.log]);
  const save = useCallback(() => {
    const { tick: now, log, saved } = progress.current;
    if (live.watchOnly || first || now <= saved) return;
    progress.current.saved = now;
    void api.put(`${path}/live`, { tick: now, log }).catch(() => {
      progress.current.saved = saved;
    });
  }, [path, first, live.watchOnly]);
  useEffect(() => {
    const timer = setInterval(save, SAVE_EVERY_MS);
    const watch = AppState.addEventListener('change', (state) => {
      if (state === 'active') return;
      setPlaying(false);
      save();
    });
    return () => {
      clearInterval(timer);
      watch.remove();
      save();
    };
  }, [save]);

  const give = (what: { c: string; o?: string; i?: string }) =>
    void order.run(async () => {
      const next = await api.post<Live>(`${path}/live`, { tick, log: live.log, order: what }, WAIT);
      progress.current.saved = Math.max(progress.current.saved, tick);
      setLive(next);
      setIndex(0);
      setTab('feed');
    });
  const close = () =>
    void finish.run(async () => {
      // The end is counted from the log, so nothing more may be saved after it.
      progress.current.saved = Number.MAX_SAFE_INTEGER;
      const done = await api.post<PlayResult>(
        `${path}/play`,
        live.watchOnly ? {} : { log: live.log },
        WAIT,
      );
      setResult(done);
    });

  const score = scoreAt(live, tick);
  const minute = minuteOf(frame);
  const colors =
    live.side === 'home'
      ? { home: color.gold, away: color.text }
      : { home: color.text, away: color.gold };

  if (result) {
    const final = result.score ?? live.score;
    return (
      <Page>
        <Card title={OUTCOME_LABEL[outcomeOf(final.home, final.away, live.side === 'home')]}>
          <Scoreline live={live} score={final} />
          <Body>{first ? 'Pierwszy mecz za wami. Klub jest już otwarty.' : 'Wynik zapisany.'}</Body>
          <Button
            label={first ? 'Wejdź do klubu' : 'Gotowe'}
            busy={finish.busy}
            onPress={() =>
              void finish.run(async () => {
                await refresh();
                if (first) router.replace('/');
                else router.back();
              })
            }
          />
        </Card>
        <StatsCard live={live} tick={live.endTick} />
      </Page>
    );
  }

  return (
    <Page
      footer={
        over ? (
          <>
            <Notice text={finish.error} />
            <Button label="Zakończ mecz" busy={finish.busy} onPress={close} />
          </>
        ) : (
          <View style={styles.controls}>
            <View style={{ flex: 1 }}>
              <Button
                label={playing ? 'Pauza' : 'Graj dalej'}
                disabled={order.busy}
                onPress={() => setPlaying((now) => !now)}
              />
            </View>
            {SPEEDS.map((value) => (
              <Chip
                key={value}
                label={`${value}×`}
                selected={value === speed}
                onPress={() => setSpeed(value)}
              />
            ))}
            <Chip label="Koniec" disabled={order.busy} onPress={() => setIndex(end)} />
          </View>
        )
      }
    >
      <View style={{ gap: space.xs }}>
        <Scoreline live={live} score={score} />
        <Body small tone="muted" style={{ textAlign: 'center' }}>
          {periodAt(live, tick)} · {minute}. minuta
        </Body>
      </View>
      <LivePitch live={live} frame={frame} colors={colors} ms={moving ? FRAME_MS / speed : 0} />
      {live.watchOnly ? (
        <Notice
          tone="warn"
          text="W Lidze ludzi oba kluby oglądają ten sam mecz. Decyduje taktyka."
        />
      ) : null}
      <Chips>
        {TABS.filter((t) => !live.watchOnly || t.id === 'feed' || t.id === 'stats').map((t) => (
          <Chip key={t.id} label={t.label} selected={t.id === tab} onPress={() => setTab(t.id)} />
        ))}
      </Chips>
      <Notice text={order.error} />
      {tab === 'feed' ? (
        <Card title="Relacja">
          {feedAt(live, tick).map((event, n) => (
            <View key={`${event.t}-${n}-${event.text}`} style={styles.event}>
              <Body bold small tone="gold" style={styles.minute}>
                {event.minute}
              </Body>
              <Body
                small
                bold={event.highlight}
                tone={event.highlight ? 'text' : 'plain'}
                style={{ flex: 1 }}
              >
                {event.text}
              </Body>
            </View>
          ))}
          {feedAt(live, tick).length === 0 ? <Body tone="muted">Mecz się zaczyna.</Body> : null}
        </Card>
      ) : tab === 'orders' ? (
        <Orders live={live} frame={frame} busy={order.busy || over} give={(c) => give({ c })} />
      ) : tab === 'subs' ? (
        <Subs live={live} frame={frame} busy={order.busy} off={over} give={give} />
      ) : (
        <StatsCard live={live} tick={tick} />
      )}
      {club ? null : <Loading />}
    </Page>
  );
}

function Scoreline({ live, score }: { live: Live; score: { home: number; away: number } }) {
  return (
    <View
      accessible
      accessibilityLabel={`${live.home.name} ${score.home}, ${live.away.name} ${score.away}`}
      style={styles.sides}
    >
      <Body bold tone={live.side === 'home' ? 'gold' : 'text'} style={styles.side}>
        {live.home.name}
      </Body>
      <Text style={styles.score}>{`${score.home}:${score.away}`}</Text>
      <Body bold tone={live.side === 'away' ? 'gold' : 'text'} style={styles.side}>
        {live.away.name}
      </Body>
    </View>
  );
}

function Orders({
  live,
  frame,
  busy,
  give,
}: {
  live: Live;
  frame: readonly number[];
  busy: boolean;
  give: (command: string) => void;
}) {
  const talk = canTalk(live, frame);
  const groups = [
    {
      title: 'Rozmowa z drużyną',
      list: talk ? live.commands.filter((c) => c.id.startsWith('talk-')) : [],
    },
    {
      title: 'Styl gry',
      list: live.commands.filter((c) => !c.id.startsWith('talk-') && !c.id.startsWith('form-')),
    },
    { title: 'Ustawienie', list: live.commands.filter((c) => c.id.startsWith('form-')) },
  ];
  const last = new Set(live.log.map((entry) => entry.c));
  return (
    <>
      {groups.map((group) =>
        group.list.length === 0 ? null : (
          <Card key={group.title} title={group.title}>
            <Chips>
              {group.list.map((c) => (
                <Chip
                  key={c.id}
                  label={c.label
                    .replace(/^(Przerwa|Układ):? /, '')
                    .replace(/^./, (l) => l.toUpperCase())}
                  disabled={busy}
                  onPress={() => give(c.id)}
                />
              ))}
            </Chips>
          </Card>
        ),
      )}
      <Body small tone="muted">
        {last.size > 0
          ? `Wydane polecenia: ${
              live.log
                .filter((entry) => entry.c !== 'sub')
                .map((entry) => live.commands.find((c) => c.id === entry.c)?.label ?? entry.c)
                .join(', ') || 'same zmiany'
            }.`
          : 'Polecenie działa od tej chwili do końca albo do następnego.'}
      </Body>
    </>
  );
}

function Subs({
  live,
  frame,
  busy,
  off,
  give,
}: {
  live: Live;
  frame: readonly number[];
  busy: boolean;
  off: boolean;
  give: (order: { c: string; o: string; i: string }) => void;
}) {
  const [out, setOut] = useState<string | null>(null);
  const [into, setInto] = useState<string | null>(null);
  const { out: onPitch, bench, left } = substitutes(live, frame);
  if (left === 0) return <Notice tone="warn" text="Wszystkie zmiany wykorzystane." />;
  if (bench.length === 0) return <Notice tone="warn" text="Nie masz nikogo na ławce." />;
  const list = (players: readonly OnList[], chosen: string | null, set: (id: string) => void) => (
    <View accessibilityRole="radiogroup" style={{ gap: space.sm }}>
      {players.map((p) => (
        <Option
          key={p.id}
          label={`${p.number}. ${p.name}`}
          description={p.energy === null ? undefined : `energia ${p.energy}`}
          selected={p.id === chosen}
          onPress={() => set(p.id)}
        />
      ))}
    </View>
  );
  const ready =
    onPitch.some((p) => p.id === out) && bench.some((p) => p.id === into) && !busy && !off;
  return (
    <>
      <Button
        label={`Zrób zmianę (zostało ${left})`}
        busy={busy}
        disabled={!ready}
        onPress={() => out && into && give({ c: 'sub', o: out, i: into })}
      />
      <Card title="Wchodzi">{list(bench, into, setInto)}</Card>
      <Card title="Schodzi">{list(onPitch, out, setOut)}</Card>
    </>
  );
}

function StatsCard({ live, tick }: { live: Live; tick: number }) {
  const stats = statsAt(live, tick);
  if (!stats) return null;
  return (
    <Card title="Statystyki">
      {live.statLabels.map((label, n) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${stats.home[n]} do ${stats.away[n]}`}
          style={styles.stat}
        >
          <Body bold tone="text" style={styles.count}>
            {stats.home[n]}
          </Body>
          <Body tone="muted" style={{ flex: 1, textAlign: 'center' }}>
            {label}
          </Body>
          <Body bold tone="text" style={styles.count}>
            {stats.away[n]}
          </Body>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  sides: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  side: { flex: 1, textAlign: 'center' },
  score: { color: color.text, fontFamily: font.heading, fontSize: 34 },
  event: { flexDirection: 'row', gap: space.sm },
  minute: { width: 44 },
  stat: { flexDirection: 'row', alignItems: 'center' },
  count: { width: 48, textAlign: 'center' },
});
