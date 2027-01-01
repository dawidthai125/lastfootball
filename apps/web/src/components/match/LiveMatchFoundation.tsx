'use client';

import type { FormationCode } from '@lastfootball/lfe';
import Link from 'next/link';
import { isTalk } from '@/lib/match/manager-commands';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';

import { AtmosphereLayer, LiveEventIcon } from '@/components/assets';
import { MatchCrest } from '@/components/match/MatchCrest';
import type { LiveEventKind, LiveMatchBundle } from '@/data/fixtures';
import { describeFanMoodChange, fanResultFromScores } from '@/lib/club/fans';
import type { ClubDto } from '@/lib/club/types';
import { createMatchCanvasRenderer, type MatchCanvasRendererApi } from '@/gameplay/canvas';
import { MATCH_CANVAS_ROOT_ID } from '@/gameplay/canvas-host';
import {
  LIVE_BALL_INTERP_MS,
  LIVE_SUB_LIMIT,
  type LiveMatchSnapshot,
  type MatchResume,
} from '@/gameplay/live-match-runtime';
import { pickCommentaryUtterance, polishVoice } from '@/lib/match/commentary';
import { useMatchProgress } from '@/gameplay/use-match-progress';
import { useLiveMatchRuntime } from '@/gameplay/use-live-match-runtime';
import type { ReplaySpeed } from '@/gameplay/replay';
import { MatchMomentOverlay } from '@/components/match/MatchMomentOverlay';
import {
  buildPostMatchSummary,
  findReplayIndexForEvent,
  isMatchFinished,
  PostMatchView,
  type PostMatchTimelineItem,
} from '@/components/match/post-match';
import { CompleteFirstMatchButton } from '@/components/onboarding/CompleteFirstMatchButton';
import { CompleteLeagueFixtureButton } from '@/components/match/CompleteLeagueFixtureButton';
import {
  fixtureStayForm,
  shouldAutoSaveFinishedFixture,
} from '@/components/match/fixture-autosave';
import { COMPLETE_FIXTURE_INITIAL } from '@/lib/fixtures/action-types';
import { completeFixture } from '@/lib/fixtures/complete-fixture';
import { COMPLETE_FIRST_MATCH_INITIAL } from '@/lib/first-match/action-types';
import { completeFirstMatch } from '@/lib/first-match/actions';
import { FIRST_MATCH_ID } from '@/lib/first-match/constants';
import { LoadingFrame } from '@/components/ui';
import type { MatchExtra } from '@/lib/fixtures/create-session';
import type { FixtureDto } from '@/lib/fixtures/types';
import { resolveFixtureReward } from '@/lib/finance';
import type { RosterPlayerSeed } from '@/lib/squad';

import './live-match.css';

/**
 * Live Match UI — LFE-UI-IMPL-02 path · LFE-UI-IMPL-06 Live/Post fidelity.
 */
export function LiveMatchFoundation({
  bundle,
  club = null,
  firstMatch = false,
  leagueFixture = null,
  ourXi = null,
  ourBench = null,
  ourFormation = '4-4-2',
  theirXi = null,
  developmentNames = [],
  fanMoodBefore = 60,
  fanMoodTickets = 0,
  resume = null,
  extra,
}: {
  bundle: LiveMatchBundle;
  club?: ClubDto | null;
  firstMatch?: boolean;
  leagueFixture?: FixtureDto | null;
  ourXi?: readonly RosterPlayerSeed[] | null;
  ourBench?: readonly RosterPlayerSeed[] | null;
  ourFormation?: FormationCode;
  theirXi?: readonly RosterPlayerSeed[] | null;
  /** Post Match development signals (LFE-PLAYERS-02). */
  developmentNames?: readonly string[];
  /** Fan mood before settle — Post Match Δ line (Information Thin). */
  fanMoodBefore?: number;
  /** Mood from the ticket price, when this match sells tickets. */
  fanMoodTickets?: number;
  /** A match that already went on continues from here. */
  resume?: MatchResume | null;
  /** Rival's bench and the rules this match plays by. */
  extra?: MatchExtra;
}) {
  const { fixture } = bundle;
  const {
    snapshot,
    dispatchUiCommand,
    runtime,
    sessionError,
    substitute,
    togglePause,
    setWatchSpeed,
  } = useLiveMatchRuntime(
    fixture,
    bundle,
    club,
    leagueFixture,
    ourXi,
    ourBench,
    ourFormation,
    theirXi,
    resume,
    extra,
  );
  useMatchProgress(
    runtime,
    !firstMatch && leagueFixture && leagueFixture.competition !== 'human' ? leagueFixture.id : null,
  );
  const usName = club?.name ?? '—';
  const usShort = club?.shortName ?? '—';
  const homeName = fixture.home ? usName : fixture.opponent;
  const awayName = fixture.home ? fixture.opponent : usName;
  const homeShort = fixture.home ? usShort : fixture.opponentShort;
  const awayShort = fixture.home ? fixture.opponentShort : usShort;

  const [viewMode, setViewMode] = useState(bundle.viewModes[0]?.id ?? 'tactical');
  const [commandId, setCommandId] = useState(bundle.commands[0]?.id ?? '');
  const [feedFilter, setFeedFilter] = useState<'all' | LiveEventKind>('all');
  const [rightTab, setRightTab] = useState<'commands' | 'stats' | 'subs'>('commands');
  const [outId, setOutId] = useState<string | null>(null);
  const [inId, setInId] = useState<string | null>(null);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [watchSpeed, setWatchSpeedState] = useState<1 | 2 | 4>(1);
  const [postMatchOpen, setPostMatchOpen] = useState(false);
  const [finalOpen, setFinalOpen] = useState(false);
  const [goalOverlay, setGoalOverlay] = useState<{
    id: string;
    title: string;
    score: string;
  } | null>(null);
  const [seenGoalIds, setSeenGoalIds] = useState<Set<string>>(() => new Set());
  const [commentatorOn, setCommentatorOn] = useState(false);
  const oldGoalsSeen = useRef(false);
  const spokenIds = useRef<Set<string>>(new Set());
  const voices = useRef<SpeechSynthesisVoice[]>([]);

  const finished = snapshot ? isMatchFinished(snapshot.matchState, snapshot.events) : false;

  // The whistle screen comes once. After that the pitch and the replay stay reachable.
  const finalShown = useRef(false);
  useEffect(() => {
    if (!finished || postMatchOpen || finalShown.current) return;
    setGoalOverlay(null);
    finalShown.current = true;
    setFinalOpen(true);
  }, [finished, postMatchOpen]);

  // Owns the single save. The summary button only displays this state.
  const [fixtureSave, saveFixture, fixtureSavePending] = useActionState(
    completeFixture,
    COMPLETE_FIXTURE_INITIAL,
  );
  const [, saveFirst, firstSavePending] = useActionState(
    completeFirstMatch,
    COMPLETE_FIRST_MATCH_INITIAL,
  );
  const fixtureSaveStarted = useRef(false);

  useEffect(() => {
    if (!snapshot || !runtime) return;
    if (
      !shouldAutoSaveFinishedFixture({
        fixtureId: firstMatch ? FIRST_MATCH_ID : (leagueFixture?.id ?? null),
        finished,
        finalOpen,
        postMatchOpen,
        started: fixtureSaveStarted.current,
      })
    ) {
      return;
    }
    fixtureSaveStarted.current = true;
    if (firstMatch) {
      const first = new FormData();
      first.set('managerLog', runtime.serializeManagerLog());
      first.set('stay', '1');
      startTransition(() => saveFirst(first));
      return;
    }
    if (!leagueFixture) return;
    saveFixture(
      fixtureStayForm(
        leagueFixture.id,
        runtime.serializeManagerLog(),
        ourFormation ?? '4-4-2',
        runtime.startedOn,
      ),
    );
  }, [
    snapshot,
    runtime,
    ourFormation,
    leagueFixture,
    firstMatch,
    finished,
    finalOpen,
    postMatchOpen,
    saveFixture,
    saveFirst,
  ]);

  useEffect(() => {
    if (!snapshot || finished || finalOpen || postMatchOpen) return;
    const goals = snapshot.feed.filter((e) => e.kind === 'goal');
    // The first look at a resumed match: what is there now was shown before.
    if (runtime?.resumedMinute != null && !oldGoalsSeen.current) {
      oldGoalsSeen.current = true;
      setSeenGoalIds(new Set(goals.map((goal) => `${goal.minute}-${goal.text ?? goal.kind}`)));
      return;
    }
    const newest = goals[goals.length - 1];
    if (!newest) return;
    const gid = `${newest.minute}-${newest.text ?? newest.kind}`;
    if (seenGoalIds.has(gid)) return;
    setSeenGoalIds((prev) => new Set(prev).add(gid));
    setGoalOverlay({
      id: gid,
      title: 'GOL!',
      score: `${snapshot.homeScore}–${snapshot.awayScore}`,
    });
  }, [snapshot, seenGoalIds, finished, finalOpen, postMatchOpen, runtime]);

  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const remember = () => {
      voices.current = synth.getVoices();
    };
    remember();
    synth.addEventListener('voiceschanged', remember);
    return () => {
      synth.removeEventListener('voiceschanged', remember);
      synth.cancel();
    };
  }, []);

  useEffect(() => {
    if (commentatorOn && !postMatchOpen && !finalOpen) return;
    window.speechSynthesis?.cancel();
  }, [commentatorOn, postMatchOpen, finalOpen]);

  useEffect(() => {
    if (!commentatorOn || postMatchOpen || finalOpen) return;
    const pick = pickCommentaryUtterance(snapshot?.feed ?? [], spokenIds.current);
    if (!pick) return;
    for (const id of pick.markIds) spokenIds.current.add(id);
    const synth = window.speechSynthesis;
    if (!synth) return;
    const utterance = new SpeechSynthesisUtterance(pick.text);
    utterance.lang = 'pl-PL';
    utterance.rate = 1.08;
    const voice = polishVoice(voices.current);
    if (voice) utterance.voice = voice;
    synth.cancel();
    synth.speak(utterance);
  }, [commentatorOn, snapshot, postMatchOpen, finalOpen]);

  const toggleCommentator = () => {
    if (commentatorOn) {
      window.speechSynthesis?.cancel();
      setCommentatorOn(false);
      return;
    }
    for (const item of snapshot?.feed ?? []) spokenIds.current.add(item.id);
    window.speechSynthesis?.resume();
    setCommentatorOn(true);
  };

  useEffect(() => {
    if (!runtime || postMatchOpen) return;
    const liveView = snapshot?.replay.source !== 'replay';
    const renderer = createMatchCanvasRenderer({
      viewMode,
      playbackMode: liveView ? 'live' : 'replay',
      interpMs: liveView ? LIVE_BALL_INTERP_MS : 50,
      stands: bundle.groundStands,
      pitch: bundle.groundPitch,
    });
    runtime.canvasHost.attachRenderer(renderer);
    if (snapshot?.replay.source === 'live') {
      runtime.canvasHost.pushFrame();
    } else {
      const model = runtime.replay.getCurrentModel();
      if (model) runtime.canvasHost.present(model);
    }
    return () => {
      runtime.canvasHost.attachRenderer(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional
  }, [runtime, viewMode, postMatchOpen, bundle.groundStands, bundle.groundPitch]);

  useEffect(() => {
    if (!runtime || postMatchOpen || !snapshot) return;
    const renderer = runtime.canvasHost.getRenderer() as MatchCanvasRendererApi | null;
    renderer?.setPlaybackMode?.(snapshot.replay.source === 'replay' ? 'replay' : 'live');
  }, [runtime, snapshot?.replay.source, postMatchOpen, snapshot]);

  if (sessionError) {
    return (
      <div data-lf-impl="LFE-UI-IMPL-06" data-mch="SCR-MCH-04" role="alert">
        <p>{sessionError}</p>
      </div>
    );
  }

  if (!runtime || !snapshot) {
    return (
      <div data-lf-impl="LFE-UI-IMPL-06" data-mch="SCR-MCH-04">
        <LoadingFrame waId="LOD-004" label="Ładowanie meczu…" />
      </div>
    );
  }

  const replay = snapshot.replay;
  const isReplay = replay.source === 'replay';
  const replayRatio = replay.length <= 1 ? 0 : clampPct((replay.index / (replay.length - 1)) * 100);

  const postSummary = buildPostMatchSummary({
    matchState: snapshot.matchState,
    events: snapshot.events,
    homeName,
    awayName,
    homeShort,
    awayShort,
  });

  // The server owns the saved score; it differs only if a squad changed during the match.
  const official = fixtureSave.score ?? { home: snapshot.homeScore, away: snapshot.awayScore };
  const rewardLine = leagueFixture
    ? (resolveFixtureReward({
        competition: leagueFixture.competition,
        matchday: leagueFixture.matchday,
        homeScore: official.home,
        awayScore: official.away,
        isHome: leagueFixture.isHome,
        leagueTier: club?.leagueTier ?? 'iv',
      })?.line ?? null)
    : null;

  const isHomeSide = leagueFixture?.isHome ?? fixture.home ?? true;
  const fanMoodLine = describeFanMoodChange(
    fanMoodBefore,
    fanResultFromScores(official.home, official.away, isHomeSide),
    fanMoodTickets,
  );

  const openReplayAt = (item?: PostMatchTimelineItem) => {
    setPostMatchOpen(false);
    if (item) {
      const idx = findReplayIndexForEvent(runtime.replayBuffer, item.tick, item.type);
      runtime.enterReplay('start');
      runtime.replaySeek(idx);
      return;
    }
    runtime.enterReplay('start');
    runtime.replayPlay();
  };

  if (postMatchOpen && finished) {
    return (
      <PostMatchView
        summary={postSummary}
        replayFrames={replay.length}
        onOpenReplay={() => openReplayAt()}
        onJumpToEvent={(item) => openReplayAt(item)}
        onDismiss={() => setPostMatchOpen(false)}
        rewardLine={rewardLine}
        fanMoodLine={fanMoodLine}
        developmentNames={developmentNames}
        continueSlot={
          firstMatch ? (
            <CompleteFirstMatchButton
              managerLog={runtime?.serializeManagerLog() ?? '[]'}
              saving={firstSavePending}
            />
          ) : leagueFixture ? (
            <CompleteLeagueFixtureButton
              fixtureId={leagueFixture.id}
              homeScore={snapshot.homeScore}
              awayScore={snapshot.awayScore}
              managerLog={runtime?.serializeManagerLog() ?? '[]'}
              formation={ourFormation ?? '4-4-2'}
              startedOn={runtime.startedOn}
              state={fixtureSave}
              pending={fixtureSavePending}
              action={saveFixture}
            />
          ) : undefined
        }
      />
    );
  }

  if (finalOpen && finished) {
    return (
      <div data-lf-impl="LFE-UI-IMPL-06" data-mch="SCR-MCH-07">
        <MatchMomentOverlay
          variant="final"
          title="Koniec meczu"
          scoreLine={`${snapshot.homeScore}–${snapshot.awayScore}`}
          primaryLabel="Podsumowanie"
          onPrimary={() => {
            setFinalOpen(false);
            setPostMatchOpen(true);
          }}
        />
      </div>
    );
  }

  const events =
    feedFilter === 'all' ? snapshot.feed : snapshot.feed.filter((e) => e.kind === feedFilter);
  const latestCommentary = snapshot.feed[snapshot.feed.length - 1];

  const playheadPct = clampPct((snapshot.matchState.clock.displayMinute / 90) * 100);
  const goalMarkers = snapshot.feed.filter((e) => e.kind === 'goal' || e.highlight);
  const isHalfTime = snapshot.periodLabel === 'Przerwa';
  const shared = leagueFixture?.competition === 'human';

  return (
    <div className="lf-live" data-lf-impl="LFE-UI-IMPL-06" data-mch="SCR-MCH-04">
      {goalOverlay ? (
        <MatchMomentOverlay
          variant="goal"
          title={goalOverlay.title}
          scoreLine={goalOverlay.score}
          onDismiss={() => setGoalOverlay(null)}
        />
      ) : null}
      {/* Broadcast scorebug — HF-MCH-04 Status strip */}
      <header
        role="group"
        aria-label="Wynik meczu"
        className={isReplay ? 'lf-live__scorebug lf-live__scorebug--replay' : 'lf-live__scorebug'}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--lf-space-1)' }}>
          <span className={isReplay ? 'lf-live__chip lf-live__chip--replay' : 'lf-live__chip'}>
            <span className="lf-live__chip-dot" aria-hidden />
            {isReplay ? 'Powtórka' : 'Na żywo'}
          </span>
          <span
            className="lf-live__viewers tabular-nums"
            style={{ fontSize: 'var(--lf-type-caption)', color: 'var(--lf-color-text-muted)' }}
          >
            {bundle.viewers} widzów
          </span>
          {finished && !isReplay ? (
            <div className="lf-live__watch">
              <button
                type="button"
                className="lf-live__watch-btn"
                onClick={() => setPostMatchOpen(true)}
              >
                Podsumowanie
              </button>
            </div>
          ) : null}
          {snapshot && !finished && !isReplay ? (
            <div className="lf-live__watch">
              <button type="button" className="lf-live__watch-btn" onClick={() => togglePause()}>
                {snapshot.sessionStatus === 'paused' ? 'Wznów' : 'Pauza'}
              </button>
              {([1, 2, 4] as const).map((speed) => (
                <button
                  key={speed}
                  type="button"
                  className="lf-live__watch-btn"
                  aria-pressed={watchSpeed === speed}
                  onClick={() => {
                    setWatchSpeed(speed);
                    setWatchSpeedState(speed);
                  }}
                >
                  {speed}×
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr',
            alignItems: 'center',
            gap: 'var(--lf-space-3)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 'var(--lf-space-2)',
              minWidth: 0,
            }}
          >
            <span
              className="truncate font-[family-name:var(--font-ui)] font-semibold"
              style={{
                fontSize: 'var(--lf-type-h2)',
                color: 'var(--lf-color-text-primary)',
                textAlign: 'right',
              }}
            >
              {homeName}
            </span>
            <MatchCrest shortName={homeShort} clubName={homeName} size="md" />
            <span
              className="font-[family-name:var(--font-ui)] font-bold tabular-nums"
              style={{
                fontSize: 'var(--lf-type-hero)',
                lineHeight: 1,
                color: 'var(--lf-color-text-primary)',
                minWidth: '1.5ch',
                textAlign: 'center',
              }}
            >
              {snapshot.homeScore}
            </span>
          </div>

          <div style={{ textAlign: 'center', paddingInline: 'var(--lf-space-2)' }}>
            <div
              className="font-[family-name:var(--font-ui)] font-bold tabular-nums"
              style={{
                fontSize: 'var(--lf-type-h1)',
                color: 'var(--lf-color-text-gold)',
                lineHeight: 1,
                letterSpacing: '0.04em',
              }}
            >
              {snapshot.clockLabel}
            </div>
            <div
              className="font-[family-name:var(--font-ui)] font-semibold uppercase"
              style={{
                marginTop: 'var(--lf-space-1)',
                fontSize: 'var(--lf-type-label)',
                letterSpacing: 'var(--lf-type-tracking-label)',
                color: 'var(--lf-color-text-muted)',
              }}
            >
              {snapshot.periodLabel}
            </div>
            {/* Only the score is announced: the clock changes all the time. */}
            <span role="status" className="sr-only">
              {homeName} {snapshot.homeScore}:{snapshot.awayScore} {awayName}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              gap: 'var(--lf-space-2)',
              minWidth: 0,
            }}
          >
            <span
              className="font-[family-name:var(--font-ui)] font-bold tabular-nums"
              style={{
                fontSize: 'var(--lf-type-hero)',
                lineHeight: 1,
                color: 'var(--lf-color-text-primary)',
                minWidth: '1.5ch',
                textAlign: 'center',
              }}
            >
              {snapshot.awayScore}
            </span>
            <MatchCrest shortName={awayShort} clubName={awayName} size="md" />
            <span
              className="truncate font-[family-name:var(--font-ui)] font-semibold"
              style={{ fontSize: 'var(--lf-type-h2)', color: 'var(--lf-color-text-primary)' }}
            >
              {awayName}
            </span>
          </div>
        </div>

        <div className="lf-live__meta" style={{ textAlign: 'right', minWidth: 0 }}>
          <div
            className="truncate font-[family-name:var(--font-ui)] font-semibold uppercase"
            style={{
              fontSize: 'var(--lf-type-label)',
              letterSpacing: 'var(--lf-type-tracking-label)',
              color: 'var(--lf-color-text-gold)',
            }}
          >
            {fixture.competitionLabel}
          </div>
          <div
            className="truncate"
            style={{
              marginTop: '2px',
              fontSize: 'var(--lf-type-caption)',
              color: 'var(--lf-color-text-secondary)',
            }}
          >
            {fixture.stadium}
          </div>
          <div style={{ fontSize: 'var(--lf-type-label)', color: 'var(--lf-color-text-faint)' }}>
            {bundle.weather} · {bundle.stadiumCapacity}
          </div>
        </div>
      </header>

      {isHalfTime ? (
        <div className="lf-live__ht" role="status" aria-live="polite">
          Przerwa · {snapshot.homeScore}–{snapshot.awayScore}
        </div>
      ) : null}

      {/* Pitch first. Commentary sits on the picture and just under it. */}
      <div className="lf-live__stage">
        {/* Canvas + commentary + timeline + momentum */}
        <div className="lf-live__pitch">
          <div className="lf-live__frame">
            <div
              id={MATCH_CANVAS_ROOT_ID}
              data-lf-canvas-host="true"
              data-match-id={fixture.id}
              data-match-phase={snapshot.matchState.phase}
              data-match-tick={snapshot.matchState.tick}
              data-view-mode={viewMode}
              aria-label="Boisko"
              className="lf-live__canvas"
            >
              <AtmosphereLayer
                layers={['floodlight', 'vignette', 'grain']}
                style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}
              />
              {/* Canvas 2D renderer mounts a <canvas> into this host (z-index 1). */}

              <div className="lf-live__call">
                <p className="lf-live__call-line" aria-live="polite">
                  {latestCommentary ? (
                    <>
                      <span className="lf-live__call-minute">{latestCommentary.minute}</span>{' '}
                      {latestCommentary.text}
                    </>
                  ) : (
                    'Komentarz pojawi się przy pierwszym zdarzeniu.'
                  )}
                </p>
                <button
                  type="button"
                  aria-pressed={commentatorOn}
                  onClick={toggleCommentator}
                  style={chipStyle(commentatorOn)}
                >
                  Komentator
                </button>
              </div>
            </div>
            <div className="lf-live__modes">
              {bundle.viewModes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  style={chipStyle(viewMode === m.id)}
                >
                  {m.label}
                </button>
              ))}
              {isReplay ? (
                <span className="lf-live__modes-note">
                  Powtórka {replay.index + 1}/{replay.length}
                </span>
              ) : null}
            </div>
          </div>

          <section aria-label="Komentarz meczu" className="lf-live__feed lf-section-shell">
            <header className="lf-section-shell__header lf-live__feed-head">
              <h2 className="lf-section-shell__title">Komentarz</h2>
              <div className="lf-live__feed-filters">
                {(
                  [
                    ['all', 'Wszystkie'],
                    ['goal', 'Gole'],
                    ['card', 'Kartki'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFeedFilter(id)}
                    style={chipStyle(feedFilter === id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </header>
            <ul className="lf-live__feed-list">
              {events.map((e) => (
                <li
                  key={e.id}
                  className={[
                    'lf-live__feed-row',
                    e.kind === 'goal' ? 'lf-live__feed-row--goal' : '',
                    e.highlight ? 'lf-live__feed-row--highlight' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span
                    className="font-[family-name:var(--font-ui)] font-semibold tabular-nums"
                    style={{ color: 'var(--lf-color-text-gold)' }}
                  >
                    {e.minute}
                  </span>
                  <LiveEventIcon kind={e.kind} highlight={Boolean(e.highlight)} size={14} />
                  <span
                    style={{
                      color: e.highlight
                        ? 'var(--lf-color-text-primary)'
                        : 'var(--lf-color-text-secondary)',
                      fontWeight: e.highlight || e.kind === 'goal' ? 600 : 400,
                    }}
                  >
                    {e.text}
                  </span>
                </li>
              ))}
              {events.length === 0 ? (
                <li className="lf-live__feed-empty">Brak zdarzeń dla filtra.</li>
              ) : null}
            </ul>
          </section>

          <details className="lf-live__more">
            <summary>Oś czasu i powtórka</summary>
            {/* Timeline with event markers */}
            <section
              aria-label="Oś czasu"
              className="lf-section-shell"
              style={{ padding: 'var(--lf-space-3)' }}
            >
              <div
                className="lf-section-shell__title"
                style={{ marginBottom: 'var(--lf-space-2)' }}
              >
                Oś czasu
              </div>
              <div
                style={{
                  position: 'relative',
                  height: 'var(--lf-space-4)',
                  background: 'var(--lf-color-bg-inset)',
                  borderRadius: 'var(--lf-radius-xs)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${playheadPct}%`,
                    background:
                      'linear-gradient(90deg, var(--lf-color-status-danger-soft), rgba(196, 163, 90, 0.25))',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: `${playheadPct}%`,
                    top: 0,
                    bottom: 0,
                    width: 2,
                    background: 'var(--lf-color-gold-base)',
                    transform: 'translateX(-1px)',
                  }}
                  title={`Minuta ${snapshot.clockLabel}`}
                />
                {goalMarkers.map((e) => (
                  <span
                    key={`tl-${e.id}`}
                    title={`${e.minute} ${e.text}`}
                    style={{
                      position: 'absolute',
                      left: `${minuteLabelToPct(e.minute)}%`,
                      top: '50%',
                      width: 8,
                      height: 8,
                      borderRadius: 'var(--lf-radius-xs)',
                      background:
                        e.kind === 'goal'
                          ? 'var(--lf-color-text-gold)'
                          : 'var(--lf-color-status-live)',
                      border: '1px solid var(--lf-color-bg-void)',
                      transform: 'translate(-50%, -50%)',
                      zIndex: 1,
                    }}
                  />
                ))}
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: 'var(--lf-space-1)',
                  fontSize: 'var(--lf-type-label)',
                  color: 'var(--lf-color-text-faint)',
                }}
              >
                <span>0′</span>
                <span>Przerwa</span>
                <span>90′</span>
              </div>
            </section>

            {/* Replay controls — recorded frames only, no Engine */}
            <section
              aria-label="Powtórka"
              className="lf-section-shell"
              style={{ padding: 'var(--lf-space-3)' }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginBottom: 'var(--lf-space-2)',
                  gap: 'var(--lf-space-2)',
                }}
              >
                <div className="lf-section-shell__title">Powtórka</div>
                <div
                  style={{
                    fontSize: 'var(--lf-type-label)',
                    color: 'var(--lf-color-text-muted)',
                    textTransform: 'uppercase',
                    letterSpacing: 'var(--lf-type-tracking-label)',
                  }}
                >
                  {isReplay ? 'oglądasz powtórkę' : 'na żywo'}
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, replay.length - 1)}
                value={replay.index}
                aria-label="Przewiń powtórkę"
                disabled={replay.length === 0}
                onChange={(e) => runtime.replaySeek(Number(e.target.value))}
                style={{
                  width: '100%',
                  accentColor: 'var(--lf-color-gold-base)',
                  marginBottom: 'var(--lf-space-2)',
                }}
              />
              <div
                style={{
                  height: 3,
                  background: 'var(--lf-color-bg-inset)',
                  borderRadius: 'var(--lf-radius-xs)',
                  marginBottom: 'var(--lf-space-2)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${replayRatio}%`,
                    height: '100%',
                    background: 'var(--lf-color-gold-base)',
                  }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 'var(--lf-space-1)',
                  alignItems: 'center',
                }}
              >
                <button
                  type="button"
                  style={chipStyle(false)}
                  onClick={() => runtime.enterReplay('start')}
                  disabled={replay.length === 0}
                >
                  Wejdź
                </button>
                <button
                  type="button"
                  style={chipStyle(replay.status === 'playing')}
                  onClick={() =>
                    replay.status === 'playing' ? runtime.replayPause() : runtime.replayPlay()
                  }
                  disabled={replay.length === 0}
                >
                  {replay.status === 'playing' ? 'Pauza' : 'Odtwórz'}
                </button>
                <button
                  type="button"
                  style={chipStyle(false)}
                  onClick={() => runtime.replayStop()}
                  disabled={replay.length === 0}
                >
                  Stop
                </button>
                {([0.5, 1, 2, 4] as ReplaySpeed[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    style={chipStyle(replay.speed === s)}
                    onClick={() => runtime.replaySetSpeed(s)}
                  >
                    {s}×
                  </button>
                ))}
                <button
                  type="button"
                  style={chipStyle(!isReplay)}
                  onClick={() => runtime.exitReplay()}
                  disabled={!isReplay}
                >
                  Wróć do meczu
                </button>
                {finished ? (
                  <button
                    type="button"
                    style={chipStyle(false)}
                    onClick={() => setPostMatchOpen(true)}
                  >
                    Po meczu
                  </button>
                ) : null}
              </div>
            </section>

            {/* Momentum */}
            <section
              aria-label="Przewaga"
              className="lf-section-shell"
              style={{ padding: 'var(--lf-space-3)' }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginBottom: 'var(--lf-space-2)',
                }}
              >
                <div className="lf-section-shell__title">Przewaga</div>
                <div
                  style={{
                    display: 'flex',
                    gap: 'var(--lf-space-3)',
                    fontSize: 'var(--lf-type-label)',
                  }}
                >
                  <span style={{ color: 'var(--lf-color-status-danger)' }}>{homeShort}</span>
                  <span style={{ color: 'var(--lf-color-text-gold)' }}>{awayShort}</span>
                </div>
              </div>
              <MomentumChart values={snapshot.momentum} />
            </section>
          </details>
        </div>

        {/* Right column */}
        <aside
          aria-label="Panel komend i kontekst"
          className="lf-live__panel lf-section-shell"
          style={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
          }}
        >
          <div
            className="lf-section-shell__header"
            style={{ flexWrap: 'wrap', gap: 'var(--lf-space-1)' }}
          >
            {(
              [
                ['commands', 'Komendy'],
                ['stats', 'Statystyki'],
                ['subs', 'Zmiany'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setRightTab(id);
                  setDecisionError(null);
                }}
                style={chipStyle(rightTab === id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div style={{ padding: 'var(--lf-space-3)', overflow: 'auto', flex: 1 }}>
            {rightTab === 'commands' ? (
              <>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 'var(--lf-space-2)',
                  }}
                >
                  {shared ? (
                    <p className="lf-live__subs-note" style={{ gridColumn: '1 / -1' }}>
                      Mecz Ligi ludzi toczy się sam. Oba kluby widzą to samo.
                    </p>
                  ) : null}
                  {bundle.commands.map((c) => {
                    const active = commandId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCommandId(c.id)}
                        style={{
                          borderWidth: 'var(--lf-border-width-hair)',
                          borderStyle: 'solid',
                          borderColor: active
                            ? 'var(--lf-color-status-live)'
                            : 'var(--lf-color-border-subtle)',
                          background: active
                            ? 'var(--lf-color-status-danger-soft)'
                            : 'var(--lf-color-bg-inset)',
                          color: active
                            ? 'var(--lf-color-status-live)'
                            : 'var(--lf-color-text-secondary)',
                          fontSize: 'var(--lf-type-caption)',
                          fontWeight: active ? 600 : 400,
                          padding: 'var(--lf-space-2)',
                          borderRadius: 'var(--lf-radius-sm)',
                          textAlign: 'left',
                          cursor: 'pointer',
                          minHeight: 'var(--lf-space-8)',
                        }}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  hidden={shared}
                  onClick={() => {
                    const applied = dispatchUiCommand(commandId);
                    setDecisionError(
                      applied
                        ? null
                        : isTalk(commandId)
                          ? 'Z drużyną rozmawiasz raz: od przerwy do 60. minuty.'
                          : 'Taktyka działa tylko gdy oglądasz mecz na żywo.',
                    );
                  }}
                  style={{
                    marginTop: 'var(--lf-space-3)',
                    width: '100%',
                    borderWidth: 'var(--lf-border-width-hair)',
                    borderStyle: 'solid',
                    borderColor: 'var(--lf-color-border-gold)',
                    background: 'var(--lf-color-gold-soft)',
                    color: 'var(--lf-color-gold-base)',
                    fontSize: 'var(--lf-type-body)',
                    fontWeight: 600,
                    padding: 'var(--lf-space-2)',
                    borderRadius: 'var(--lf-radius-sm)',
                    cursor: 'pointer',
                  }}
                >
                  Zastosuj zmiany
                </button>
                {decisionError ? (
                  <p className="lf-live__subs-error" role="alert">
                    {decisionError}
                  </p>
                ) : null}
                {runtime?.resumedMinute != null ? (
                  <p className="lf-live__tactic" role="status">
                    Mecz wznowiony od {runtime.resumedMinute}&apos;.
                  </p>
                ) : null}
                <p className="lf-live__tactic">
                  {shared ? 'Gospodarze: układ' : 'Układ'} {snapshot.tactics.formationCode} ·
                  pressing {snapshot.tactics.pressing} · tempo {snapshot.tactics.tempo} · mentalność{' '}
                  {snapshot.tactics.mentality}
                </p>
              </>
            ) : null}

            {rightTab === 'stats' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--lf-space-3)' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 'var(--lf-type-label)',
                    letterSpacing: 'var(--lf-type-tracking-label)',
                    textTransform: 'uppercase',
                    color: 'var(--lf-color-text-faint)',
                  }}
                >
                  <span>{homeShort}</span>
                  <span>Statystyki</span>
                  <span>{awayShort}</span>
                </div>
                {snapshot.stats.map((s) => (
                  <StatDualBar key={s.label} label={s.label} home={s.home} away={s.away} />
                ))}
              </div>
            ) : null}

            {rightTab === 'subs' && shared ? (
              <p className="lf-live__subs-note">W meczu Ligi ludzi zmiany robi asystent.</p>
            ) : null}
            {rightTab === 'subs' && !shared ? (
              <LiveSubs
                snapshot={snapshot}
                home={fixture.home}
                isReplay={isReplay}
                outId={outId}
                inId={inId}
                error={decisionError}
                onOut={setOutId}
                onIn={setInId}
                onConfirm={() => {
                  if (!outId || !inId) {
                    setDecisionError('Wybierz kto schodzi i kto wchodzi.');
                    return;
                  }
                  const result = substitute(outId, inId);
                  setDecisionError(result.ok ? null : (result.error ?? 'Zmiana nie weszła.'));
                  if (result.ok) {
                    setOutId(null);
                    setInId(null);
                  }
                }}
              />
            ) : null}
          </div>

          <div
            style={{
              padding: 'var(--lf-space-2) var(--lf-space-3)',
              borderTopWidth: 'var(--lf-border-width-hair)',
              borderTopStyle: 'solid',
              borderTopColor: 'var(--lf-color-border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--lf-space-1)',
            }}
          >
            <Link
              href={`/match/${fixture.id}/tunnel`}
              style={{ fontSize: 'var(--lf-type-caption)', color: 'var(--lf-color-text-gold)' }}
            >
              ← Przed meczem
            </Link>
            {firstMatch ? null : (
              <Link
                href="/matches"
                style={{ fontSize: 'var(--lf-type-caption)', color: 'var(--lf-color-text-muted)' }}
              >
                Terminarz
              </Link>
            )}
          </div>
        </aside>
      </div>

      {/* Possession footer — broadcast bar */}
      <footer
        aria-label="Posiadanie"
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto minmax(0, 1fr) auto',
          gap: 'var(--lf-space-3)',
          alignItems: 'center',
          borderWidth: 'var(--lf-border-width-hair)',
          borderStyle: 'solid',
          borderColor: 'var(--lf-color-border-subtle)',
          background: 'var(--lf-color-bg-panel)',
          borderRadius: 'var(--lf-radius-sm)',
          padding: 'var(--lf-space-2) var(--lf-space-3)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--lf-space-2)' }}>
          <MatchCrest shortName={homeShort} clubName={homeName} size="sm" />
          <span
            className="font-[family-name:var(--font-ui)] font-bold tabular-nums"
            style={{ color: 'var(--lf-color-status-danger)', fontSize: 'var(--lf-type-h2)' }}
          >
            {snapshot.possession.home}%
          </span>
        </div>

        <div>
          <div
            className="font-[family-name:var(--font-ui)] font-semibold uppercase"
            style={{
              textAlign: 'center',
              marginBottom: 'var(--lf-space-1)',
              fontSize: 'var(--lf-type-label)',
              letterSpacing: 'var(--lf-type-tracking-label)',
              color: 'var(--lf-color-text-faint)',
            }}
          >
            Posiadanie
          </div>
          <div
            style={{
              display: 'flex',
              height: 'var(--lf-space-3)',
              borderRadius: 'var(--lf-radius-xs)',
              overflow: 'hidden',
              background: 'var(--lf-color-bg-inset)',
              borderWidth: 'var(--lf-border-width-hair)',
              borderStyle: 'solid',
              borderColor: 'var(--lf-color-border-subtle)',
            }}
          >
            <div
              style={{
                width: `${snapshot.possession.home}%`,
                background: 'var(--lf-color-status-danger)',
              }}
            />
            <div
              style={{
                width: `${snapshot.possession.away}%`,
                background: 'var(--lf-color-gold-base)',
              }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--lf-space-2)' }}>
          <span
            className="font-[family-name:var(--font-ui)] font-bold tabular-nums"
            style={{ color: 'var(--lf-color-text-gold)', fontSize: 'var(--lf-type-h2)' }}
          >
            {snapshot.possession.away}%
          </span>
          <MatchCrest shortName={awayShort} clubName={awayName} size="sm" />
        </div>
      </footer>
    </div>
  );
}

function LiveSubs({
  snapshot,
  home,
  isReplay,
  outId,
  inId,
  error,
  onOut,
  onIn,
  onConfirm,
}: {
  snapshot: LiveMatchSnapshot;
  home: boolean;
  isReplay: boolean;
  outId: string | null;
  inId: string | null;
  error: string | null;
  onOut: (id: string) => void;
  onIn: (id: string) => void;
  onConfirm: () => void;
}) {
  const state = snapshot.matchState;
  const side = home ? 'home' : 'away';
  const lineup = side === 'home' ? state.homeLineup : state.awayLineup;
  const gone = new Set<string>([
    ...state.substitutions.map((sub) => sub.playerOutId),
    ...state.injuries.filter((injury) => injury.forcedOff).map((injury) => injury.playerId),
  ]);
  const bench = (side === 'home' ? state.homeBench : state.awayBench).playerIds.filter(
    (id) => !state.rules || !gone.has(id),
  );
  const used = state.substitutions.filter((sub) => sub.side === side).length;
  const remaining = Math.max(0, LIVE_SUB_LIMIT - used);
  const label = (id: string) => {
    const player = state.players.find((item) => item.id === id);
    return player ? `${player.shirtNumber} ${player.name}` : id;
  };

  return (
    <div className="lf-live__subs">
      <p className="lf-live__subs-note">
        {isReplay
          ? 'Zmiany wchodzą tylko na żywo. Wyjdź z powtórki.'
          : `Pozostałe zmiany: ${remaining}/${LIVE_SUB_LIMIT}. Pauza zatrzymuje zegar.`}
      </p>
      {error ? (
        <p className="lf-live__subs-error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="lf-live__subs-label">Schodzi</p>
      <div className="lf-live__subs-grid">
        {lineup.slots.map((slot) => (
          <button
            key={slot.playerId}
            type="button"
            className="lf-live__choice"
            aria-pressed={outId === slot.playerId}
            disabled={isReplay || remaining === 0}
            onClick={() => onOut(slot.playerId)}
          >
            {label(slot.playerId)}
          </button>
        ))}
      </div>
      <p className="lf-live__subs-label">Wchodzi</p>
      {bench.length === 0 ? (
        <p className="lf-live__subs-note">Brak zdrowych rezerwowych w kadrze.</p>
      ) : (
        <div className="lf-live__subs-grid">
          {bench.map((id) => (
            <button
              key={id}
              type="button"
              className="lf-live__choice"
              aria-pressed={inId === id}
              disabled={isReplay || remaining === 0}
              onClick={() => onIn(id)}
            >
              {label(id)}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className="lf-live__subs-go"
        disabled={isReplay || remaining === 0 || !outId || !inId}
        onClick={onConfirm}
      >
        Wykonaj zmianę
      </button>
    </div>
  );
}

function StatDualBar({ label, home, away }: { label: string; home: number; away: number }) {
  const total = home + away || 1;
  const homePct = (home / total) * 100;
  const awayPct = (away / total) * 100;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: 'var(--lf-space-1)',
          fontSize: 'var(--lf-type-caption)',
        }}
      >
        <span
          className="font-semibold tabular-nums"
          style={{ color: 'var(--lf-color-status-danger)' }}
        >
          {home}
        </span>
        <span style={{ color: 'var(--lf-color-text-muted)' }}>{label}</span>
        <span className="font-semibold tabular-nums" style={{ color: 'var(--lf-color-text-gold)' }}>
          {away}
        </span>
      </div>
      <div
        style={{
          display: 'flex',
          height: 'var(--lf-space-2)',
          borderRadius: 'var(--lf-radius-xs)',
          overflow: 'hidden',
          background: 'var(--lf-color-bg-inset)',
        }}
      >
        <div style={{ width: `${homePct}%`, background: 'var(--lf-color-status-danger)' }} />
        <div style={{ width: `${awayPct}%`, background: 'var(--lf-color-gold-base)' }} />
      </div>
    </div>
  );
}

function chipStyle(active: boolean): CSSProperties {
  return {
    borderWidth: 'var(--lf-border-width-hair)',
    borderStyle: 'solid',
    borderColor: active ? 'var(--lf-color-border-gold)' : 'var(--lf-color-border-subtle)',
    background: active ? 'var(--lf-color-gold-soft)' : 'rgba(3, 5, 10, 0.55)',
    color: active ? 'var(--lf-color-gold-base)' : 'var(--lf-color-text-muted)',
    fontSize: 'var(--lf-type-label)',
    letterSpacing: 'var(--lf-type-tracking-label)',
    textTransform: 'uppercase' as const,
    padding: 'var(--lf-space-1) var(--lf-space-2)',
    borderRadius: 'var(--lf-radius-sm)',
    cursor: 'pointer',
    fontFamily: 'var(--font-ui)',
    fontWeight: 600,
  };
}

function clampPct(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.min(100, Math.max(0, n));
}

function minuteLabelToPct(minuteLabel: string): number {
  const n = Number.parseInt(minuteLabel, 10);
  if (Number.isNaN(n)) return 0;
  return clampPct((n / 90) * 100);
}

function MomentumChart({ values }: { values: readonly number[] }) {
  const w = 100;
  const h = 36;
  const mid = h / 2;

  const homeArea = buildAreaPath(values, w, h, true);
  const awayArea = buildAreaPath(values, w, h, false);
  const homeLine = values
    .map((v, i) => {
      const x = values.length <= 1 ? 0 : (i / (values.length - 1)) * w;
      const y = h - (v / 100) * h;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      style={{
        width: '100%',
        height: 'calc(var(--lf-space-8) + var(--lf-space-2))',
        display: 'block',
      }}
      aria-hidden
    >
      <line
        x1="0"
        y1={mid}
        x2={w}
        y2={mid}
        stroke="var(--lf-color-border-subtle)"
        strokeWidth="0.5"
      />
      <path d={homeArea} fill="var(--lf-color-status-danger)" opacity="0.28" />
      <path d={awayArea} fill="var(--lf-color-gold-base)" opacity="0.22" />
      <polyline
        fill="none"
        stroke="var(--lf-color-status-danger)"
        strokeWidth="1.25"
        points={homeLine}
      />
      <polyline
        fill="none"
        stroke="var(--lf-color-gold-base)"
        strokeWidth="1.25"
        points={values
          .map((v, i) => {
            const x = values.length <= 1 ? 0 : (i / (values.length - 1)) * w;
            const y = h - ((100 - v) / 100) * h;
            return `${x},${y}`;
          })
          .join(' ')}
      />
    </svg>
  );
}

function buildAreaPath(values: readonly number[], w: number, h: number, home: boolean): string {
  if (values.length === 0) return '';
  const pts = values.map((v, i) => {
    const x = values.length <= 1 ? 0 : (i / (values.length - 1)) * w;
    const y = home ? h - (v / 100) * h : h - ((100 - v) / 100) * h;
    return { x, y };
  });
  const mid = h / 2;
  let d = `M 0 ${mid}`;
  for (const p of pts) d += ` L ${p.x} ${p.y}`;
  d += ` L ${w} ${mid} Z`;
  return d;
}
