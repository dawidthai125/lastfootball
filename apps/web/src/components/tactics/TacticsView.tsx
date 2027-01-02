'use client';

import Link from 'next/link';
import { useActionState, useMemo, useState } from 'react';
import {
  FORMATION_CODES,
  formationByCode,
  PLAYER_DUTIES,
  positionLoss,
  type PitchRole,
  type PlayerDutyId,
} from '@lastfootball/lfe';

import { StateBanner } from '@/components/ui';
import { orderForFormation } from '@/lib/match/order-xi';
import { roleLabel } from '@/lib/match/role-label';
import { saveTactic } from '@/lib/tactics/actions';
import {
  MENTALITIES,
  PLUS_TACTIC_SLOTS,
  TACTIC_NAME_MAX,
  type ClubTactic,
  type SavedTactic,
} from '@/lib/tactics/club-tactic';
import { DUTY_LABEL, MENTALITY_LABEL } from '@/lib/tactics/labels';

import './tactics.css';

export type TacticsPlayer = {
  readonly id: string;
  readonly name: string;
  readonly number: number;
  readonly position: string;
  readonly role: string | null;
};

const DUTIES = Object.entries(PLAYER_DUTIES) as [
  PlayerDutyId,
  { readonly roles: readonly PitchRole[] },
][];

const sameTactic = (a: ClubTactic, b: ClubTactic) =>
  a.formation === b.formation &&
  a.mentality === b.mentality &&
  JSON.stringify(Object.entries(a.roles).sort()) === JSON.stringify(Object.entries(b.roles).sort());

/** How the club starts its matches: shape, mentality and what each starter does. */
export function TacticsView({
  current,
  saved,
  slots,
  starters,
}: {
  current: ClubTactic;
  saved: readonly SavedTactic[];
  slots: number;
  starters: readonly TacticsPlayer[];
}) {
  const [tactic, setTactic] = useState(current);
  const [name, setName] = useState('');
  const [state, action, pending] = useActionState(saveTactic, {});

  const eleven = useMemo(() => {
    const ordered = orderForFormation(
      starters.map((p) => ({ ...p, role: (p.role ?? 'CM') as PitchRole })),
      tactic.formation,
    );
    return formationByCode(tactic.formation).slots.flatMap((slot, index) => {
      const player = ordered[index];
      return player ? [{ slot, player, loss: positionLoss(slot.role, player.role) }] : [];
    });
  }, [starters, tactic.formation]);

  const changed = !sameTactic(tactic, current);
  const setRole = (playerId: string, duty: string) => {
    const roles = { ...tactic.roles };
    if (duty) roles[playerId] = duty;
    else delete roles[playerId];
    setTactic({ ...tactic, roles });
  };

  return (
    <div className="lf-tac">
      <header className="lf-tac__head">
        <p className="lf-tac__eyebrow">Taktyka</p>
        <h1 className="lf-tac__title">Jak zaczynasz mecze</h1>
        <p className="lf-tac__note">
          Działa w lidze, pucharze, wyzwaniach i Lidze ludzi. W trakcie meczu możesz ją zmienić.
          Mecz Ligi ludzi gra taktyką zapisaną przed jego początkiem.
        </p>
      </header>

      <section className="lf-tac__block" aria-labelledby="lf-tac-shape">
        <h2 id="lf-tac-shape" className="lf-tac__label">
          Ustawienie
        </h2>
        <div className="lf-tac__chips" role="group" aria-labelledby="lf-tac-shape">
          {FORMATION_CODES.map((code) => (
            <button
              key={code}
              type="button"
              className="lf-tac__chip"
              aria-pressed={tactic.formation === code}
              onClick={() => setTactic({ ...tactic, formation: code })}
            >
              {code}
            </button>
          ))}
        </div>
        <h2 id="lf-tac-mood" className="lf-tac__label">
          Nastawienie na początek
        </h2>
        <div className="lf-tac__chips" role="group" aria-labelledby="lf-tac-mood">
          {MENTALITIES.map((value) => (
            <button
              key={value}
              type="button"
              className="lf-tac__chip"
              aria-pressed={tactic.mentality === value}
              onClick={() => setTactic({ ...tactic, mentality: value })}
            >
              {MENTALITY_LABEL[value]}
            </button>
          ))}
        </div>
      </section>

      <div className="lf-tac__pitch" aria-hidden>
        {eleven.map(({ slot, player, loss }) => (
          <span
            key={player.id}
            className={loss > 0.05 ? 'lf-tac__spot lf-tac__spot--off' : 'lf-tac__spot'}
            style={{ left: `${slot.anchor.y * 100}%`, top: `${(1 - slot.anchor.x) * 100}%` }}
          >
            {player.number}
          </span>
        ))}
      </div>

      <section className="lf-tac__block" aria-labelledby="lf-tac-roles">
        <h2 id="lf-tac-roles" className="lf-tac__label">
          Role zawodników
        </h2>
        {starters.length < 11 ? (
          <StateBanner tone="info">W składzie jest mniej niż 11 zawodników.</StateBanner>
        ) : null}
        <ul className="lf-tac__list">
          {eleven.map(({ slot, player, loss }) => {
            const options = DUTIES.filter(([, duty]) => duty.roles.includes(slot.role));
            const stored = tactic.roles[player.id] ?? '';
            const chosen = options.find(([id]) => id === stored)?.[0];
            return (
              <li key={player.id} className="lf-tac__row">
                <span className="lf-tac__pos">{roleLabel(slot.role)}</span>
                <span className="lf-tac__who">
                  {player.name}
                  {loss > 0.05 ? (
                    <span className="lf-tac__off">
                      Nie swoja pozycja: −{Math.round(loss * 100)}% umiejętności
                    </span>
                  ) : null}
                  {chosen ? <span className="lf-tac__hint">{DUTY_LABEL[chosen].note}</span> : null}
                </span>
                <select
                  className="lf-tac__select"
                  aria-label={`Rola: ${player.name}`}
                  value={chosen ?? ''}
                  onChange={(event) => setRole(player.id, event.target.value)}
                >
                  <option value="">Bez roli</option>
                  {options.map(([id]) => (
                    <option key={id} value={id}>
                      {DUTY_LABEL[id].name}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>
        <Link href="/squad" className="lf-tac__link">
          Zmień skład
        </Link>
      </section>

      {state.error ? <StateBanner tone="error">{state.error}</StateBanner> : null}
      {state.message && !changed ? <StateBanner tone="info">{state.message}</StateBanner> : null}

      <form action={action} className="lf-tac__form">
        <input type="hidden" name="intent" value="save" />
        <input type="hidden" name="tactic" value={JSON.stringify(tactic)} />
        <button type="submit" className="lf-tac__primary" disabled={pending || !changed}>
          {pending ? 'Zapisuję…' : changed ? 'Zapisz i graj tak' : 'Tak teraz grasz'}
        </button>
      </form>

      <section className="lf-tac__block" aria-labelledby="lf-tac-saved">
        <h2 id="lf-tac-saved" className="lf-tac__label">
          Zapisane taktyki {saved.length}/{slots}
        </h2>
        {saved.length === 0 ? (
          <p className="lf-tac__note">Zapisz ustawienia pod nazwą, żeby szybko do nich wrócić.</p>
        ) : null}
        {slots < PLUS_TACTIC_SLOTS ? (
          <p className="lf-tac__note">
            <Link href="/shop">Menedżer Plus</Link> daje {PLUS_TACTIC_SLOTS} miejsc na taktyki.
          </p>
        ) : null}
        <ul className="lf-tac__list">
          {saved.map((item) => (
            <li key={item.name} className="lf-tac__row">
              <span className="lf-tac__who">
                {item.name}
                <span className="lf-tac__hint">
                  {item.tactic.formation} · {MENTALITY_LABEL[item.tactic.mentality]} · role:{' '}
                  {Object.keys(item.tactic.roles).length}
                </span>
              </span>
              <button
                type="button"
                className="lf-tac__chip"
                aria-pressed={sameTactic(item.tactic, tactic)}
                onClick={() => setTactic(item.tactic)}
              >
                Wczytaj
              </button>
              <form action={action}>
                <input type="hidden" name="intent" value="delete" />
                <input type="hidden" name="name" value={item.name} />
                <button type="submit" className="lf-tac__chip" disabled={pending}>
                  Usuń
                </button>
              </form>
            </li>
          ))}
        </ul>
        <form action={action} className="lf-tac__form lf-tac__form--row">
          <input type="hidden" name="intent" value="store" />
          <input type="hidden" name="tactic" value={JSON.stringify(tactic)} />
          <input
            className="lf-tac__input"
            name="name"
            value={name}
            maxLength={TACTIC_NAME_MAX}
            placeholder="Nazwa, np. Na wyjazd"
            aria-label="Nazwa taktyki"
            onChange={(event) => setName(event.target.value)}
          />
          <button type="submit" className="lf-tac__chip" disabled={pending || !name.trim()}>
            Zapisz pod nazwą
          </button>
        </form>
      </section>
    </div>
  );
}
