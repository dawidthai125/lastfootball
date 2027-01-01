import { isCrestPattern } from '@/lib/club/look';
import Link from 'next/link';

import { AtmosphereLayer, ClubCrest, PlayerPortrait } from '@/components/assets';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatMoney } from '@/lib/finance/format-money';
import { ContractTalkForm } from '@/components/squad/ContractTalkForm';
import { LoanButton } from '@/components/squad/LoanButton';
import { PlayerTalkForm } from '@/components/squad/PlayerTalkForm';
import { CaptainButton } from '@/components/squad/CaptainButton';
import { SetPieceButton } from '@/components/squad/SetPieceButton';
import {
  demandWage,
  isTalkPersonality,
  contractTalkOpen,
  renewedContractSeason,
} from '@/lib/squad/contract-talk';
import { captainLabel, TALENTS } from '@/lib/squad/talents';
import { personalityLabel, type Personality } from '@/lib/squad/depth';
import { playerStatusLabel, type SquadPlayerDto } from '@/lib/squad';
import { SectionShell } from '@/components/panel/SectionShell';
import type { PlayerTotals } from '@/lib/stats/store';
import { sumByPlayer } from '@/lib/stats/totals';

import './squad-decision.css';

type SquadPlayer = SquadPlayerDto;

function talkPersonality(value: string | undefined) {
  if (value && isTalkPersonality(value)) return value;
  return 'spokojny' as const;
}

function statusTone(status: SquadPlayer['status']): {
  border: string;
  bg: string;
  text: string;
} {
  switch (status) {
    case 'READY':
      return {
        border: 'var(--lf-color-status-ok)',
        bg: 'var(--lf-color-status-ok-soft)',
        text: 'var(--lf-color-status-ok)',
      };
    case 'INJURED':
      return {
        border: 'var(--lf-color-status-danger)',
        bg: 'var(--lf-color-status-danger-soft)',
        text: 'var(--lf-color-status-danger)',
      };
    case 'TIRED':
      return {
        border: 'var(--lf-color-status-warn)',
        bg: 'var(--lf-color-status-warn-soft)',
        text: 'var(--lf-color-status-warn)',
      };
    case 'SUSPENDED':
    case 'DEPARTED':
      return {
        border: 'var(--lf-color-border-strong)',
        bg: 'var(--lf-color-bg-inset)',
        text: 'var(--lf-color-text-muted)',
      };
  }
}

/** Hero — identity only (status chip kept as identity signal). */
export function PlayerHero({
  player,
  club,
}: {
  player: SquadPlayer;
  club: {
    name: string;
    shortName: string;
    crestTemplateId?: string | null;
    primaryColor?: string;
    secondaryColor?: string;
  };
}) {
  const tone = statusTone(player.status);

  return (
    <AtmosphereLayer aria-label="Bohater zawodnika" className="lf-sq-detail__hero">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 'var(--lf-space-4)',
          padding: 'var(--lf-space-5)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 'var(--lf-space-2)' }}>
          <PlayerPortrait playerId={player.id} name={player.name} size="lg" />
          <ClubCrest
            shortName={club.shortName}
            clubName={club.name}
            crestTemplateId={club.crestTemplateId}
            secondaryColor={club.secondaryColor}
            accentColor={isCrestPattern(club.crestTemplateId ?? '') ? club.primaryColor : undefined}
            size="sm"
          />
        </div>

        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <p
            className="font-[family-name:var(--font-ui)] font-semibold uppercase"
            style={{
              margin: 0,
              fontSize: 'var(--lf-type-label)',
              letterSpacing: 'var(--lf-type-tracking-label)',
              color: 'var(--lf-color-text-gold)',
            }}
          >
            Zawodnik · {player.nationality}
          </p>
          <h1
            className="font-[family-name:var(--font-ui)] font-bold"
            style={{
              margin: 0,
              marginTop: 'var(--lf-space-1)',
              fontSize: 'var(--lf-type-hero)',
              lineHeight: 1.1,
              color: 'var(--lf-color-text-primary)',
            }}
          >
            {player.name}
          </h1>
          <p
            style={{
              margin: 0,
              marginTop: 'var(--lf-space-2)',
              fontSize: 'var(--lf-type-caption)',
              color: 'var(--lf-color-text-muted)',
            }}
          >
            Numer{' '}
            <strong className="tabular-nums" style={{ color: 'var(--lf-color-text-primary)' }}>
              {player.shirtNumber}
            </strong>
            {' · '}
            Poz.{' '}
            <strong style={{ color: 'var(--lf-color-text-primary)' }}>{player.position}</strong>
            {' · '}
            Wiek{' '}
            <strong className="tabular-nums" style={{ color: 'var(--lf-color-text-primary)' }}>
              {player.age}
            </strong>
          </p>
        </div>

        <span
          className="font-[family-name:var(--font-ui)] font-semibold uppercase"
          style={{
            fontSize: 'var(--lf-type-label)',
            letterSpacing: 'var(--lf-type-tracking-label)',
            padding: 'var(--lf-space-1) var(--lf-space-2)',
            borderWidth: 'var(--lf-border-width-hair)',
            borderStyle: 'solid',
            borderRadius: 'var(--lf-radius-sm)',
            borderColor: tone.border,
            background: tone.bg,
            color: tone.text,
            flexShrink: 0,
          }}
        >
          {playerStatusLabel(player.status, player.suspensionMatches, player.injuryMatches)}
        </span>
      </div>
    </AtmosphereLayer>
  );
}

/** Decision row — equal weight paths; back to squad highlighted (not Transfers-first). */
export function PlayerActions({ player }: { player: SquadPlayer }) {
  return (
    <nav className="lf-sq-detail__decisions" aria-label={`Decyzje: ${player.name}`}>
      <Link href="/squad" className="lf-sq-detail__decision lf-sq-detail__decision--back">
        Wróć do kadry
      </Link>
      <Link href="/training" className="lf-sq-detail__decision">
        Trening
      </Link>
      <Link href="/transfers" className="lf-sq-detail__decision">
        Transfery
      </Link>
    </nav>
  );
}

/** Status strip — form / energy / skill (after decision). */
export function PlayerStatus({ player }: { player: SquadPlayer }) {
  return (
    <div className="lf-sq-detail__status" aria-label="Status zawodnika">
      <span>
        Forma <strong>{player.form}</strong>
      </span>
      <span>
        Energia <strong>{player.energy}</strong>
      </span>
      <span>
        Umiejętność <strong style={{ color: 'var(--lf-color-text-gold)' }}>{player.skill}</strong>
      </span>
      <span>
        Potencjał <strong>{player.potentialLabel}</strong>
      </span>
      <span>
        Kariera <strong>{player.careerPhaseLabel}</strong>
      </span>
      <span>
        Status{' '}
        <strong>
          {playerStatusLabel(player.status, player.suspensionMatches, player.injuryMatches)}
        </strong>
      </span>
      {player.status === 'INJURED' || player.status === 'SUSPENDED' ? (
        <span>Pauzę skraca o jeden każdy mecz klubu i każdy dzień bez meczu.</span>
      ) : null}
    </div>
  );
}

export function PlayerAttributes({ player }: { player: SquadPlayer }) {
  return (
    <SectionShell title="Atrybuty">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--lf-space-3)' }}>
        {player.attributes.map((a) => (
          <ProgressBar key={a.label} label={a.label} value={a.value} tone="gold" />
        ))}
      </div>
    </SectionShell>
  );
}

/** Talents (GDD 7.16) and what the player brings as a captain. */
export function PlayerTalents({ player }: { player: SquadPlayer }) {
  const talents = player.talents ?? [];
  const lead = captainLabel(player.leadership ?? 50);
  return (
    <SectionShell title="Talenty">
      {talents.length === 0 ? (
        <p style={{ margin: 0 }}>Ten zawodnik nie ma wyjątkowego talentu.</p>
      ) : (
        <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
          {talents.map((talent) => (
            <li key={talent}>
              <strong>{TALENTS[talent].label}</strong>: {TALENTS[talent].effect}
            </li>
          ))}
        </ul>
      )}
      <p
        style={{
          margin: 0,
          marginTop: 'var(--lf-space-2)',
          fontSize: 'var(--lf-type-caption)',
          color: 'var(--lf-color-text-muted)',
        }}
      >
        Jako kapitan: {lead}.
      </p>
    </SectionShell>
  );
}

export function PlayerContract({ player, season }: { player: SquadPlayer; season: number }) {
  const c = player.contract;
  const rows = [
    { label: 'Wynagrodzenie', value: `${formatMoney(c.wage)} / tydz.` },
    { label: 'Ważny do', value: c.until },
    { label: 'Klauzula', value: formatMoney(c.clause) },
    { label: 'Rola', value: c.role },
    { label: 'Morale', value: String(player.morale ?? 60) },
    {
      label: 'Osobowość',
      value: personalityLabel((player.personality as Personality | undefined) ?? 'spokojny'),
    },
  ];

  return (
    <SectionShell title="Kontrakt">
      <dl
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 'var(--lf-space-3)',
          margin: 0,
        }}
      >
        {rows.map((r) => (
          <div key={r.label}>
            <dt
              className="font-[family-name:var(--font-ui)] font-semibold uppercase"
              style={{
                fontSize: 'var(--lf-type-label)',
                letterSpacing: 'var(--lf-type-tracking-label)',
                color: 'var(--lf-color-text-faint)',
              }}
            >
              {r.label}
            </dt>
            <dd
              className="tabular-nums"
              style={{
                margin: 0,
                marginTop: 'var(--lf-space-1)',
                fontSize: 'var(--lf-type-body)',
                color: 'var(--lf-color-text-primary)',
              }}
            >
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
      <div style={{ marginTop: 'var(--lf-space-3)' }}>
        <CaptainButton playerId={player.id} active={player.captain === true} />
        <SetPieceButton
          playerId={player.id}
          active={player.setPiece === true}
          goalkeeper={player.position === 'BR'}
        />
        {player.onLoan === true ? null : <PlayerTalkForm playerId={player.id} />}
        {player.emergency === true ? (
          <p style={{ margin: '0.5rem 0 0' }}>
            Junior awaryjny. Ma kontrakt do końca sezonu, nie można go sprzedać ani wypożyczyć.
          </p>
        ) : player.loanedIn === true ? null : player.onLoan === true ? (
          <p style={{ margin: '0.5rem 0 0' }}>
            O kontrakcie porozmawiasz po powrocie z wypożyczenia.
          </p>
        ) : (
          <ContractTalkForm
            playerId={player.id}
            demand={demandWage(c.wage, talkPersonality(player.personality))}
            extended={!contractTalkOpen(c.season ?? null, season)}
            untilSeason={renewedContractSeason(season)}
          />
        )}
        {player.emergency === true ? null : (
          <LoanButton
            playerId={player.id}
            position={player.position}
            starter={player.starter}
            onLoan={player.onLoan === true}
            loanedIn={player.loanedIn === true}
          />
        )}
      </div>
    </SectionShell>
  );
}

/** Goals and assists for this club (D143). Null = the read failed. */
export function PlayerStats({
  totals,
  season,
}: {
  totals: readonly PlayerTotals[] | null;
  season: number;
}) {
  const lines = [
    {
      label: 'Ten sezon',
      line: totals && sumByPlayer(totals.filter((r) => r.season === season))[0],
    },
    { label: 'W klubie', line: totals && sumByPlayer(totals)[0] },
  ];
  return (
    <SectionShell title="Statystyki">
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {lines.map(({ label, line }) => (
          <li
            key={label}
            style={{
              paddingBlock: 'var(--lf-space-2)',
              fontSize: 'var(--lf-type-table)',
              color: 'var(--lf-color-text-muted)',
            }}
          >
            {label}:{' '}
            {totals
              ? `mecze ${line?.matches ?? 0}, gole ${line?.goals ?? 0}, asysty ${line?.assists ?? 0}`
              : 'nie udało się wczytać'}
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}

export function PlayerHistory({ player }: { player: SquadPlayer }) {
  return (
    <SectionShell title="Historia">
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {player.history.map((line) => (
          <li
            key={line}
            style={{
              borderBottomWidth: 'var(--lf-border-width-hair)',
              borderBottomStyle: 'solid',
              borderBottomColor: 'var(--lf-color-border-subtle)',
              paddingBlock: 'var(--lf-space-2)',
              fontSize: 'var(--lf-type-table)',
              color: 'var(--lf-color-text-muted)',
            }}
          >
            {line}
          </li>
        ))}
      </ul>
    </SectionShell>
  );
}
