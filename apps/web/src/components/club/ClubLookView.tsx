'use client';

/* eslint-disable @next/next/no-img-element -- drawn in the browser from the chosen colours */
import Link from 'next/link';
import { useActionState, useState } from 'react';

import { StateBanner } from '@/components/ui';
import { saveClubLook } from '@/lib/club/actions-look';
import { crestSrcByTemplateId } from '@/lib/club/catalog';
import { crestSvg, isCrestPattern, kitSvg, LOOK_OPTIONS, svgUrl } from '@/lib/club/look';
import type { ClubDto } from '@/lib/club/types';
import type { OwnerPerks } from '@/lib/shop/perks';

import '../tactics/tactics.css';
import './look.css';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Colours, crest and shirt. Packs bought in the app open here too. */
export function ClubLookView({ club, perks }: { club: ClubDto; perks: OwnerPerks }) {
  const startColors =
    LOOK_OPTIONS.colors.find(
      (c) => same(c.primary, club.primaryColor) && same(c.secondary, club.secondaryColor),
    )?.id ?? 'current';
  const [colors, setColors] = useState(startColors);
  const [crest, setCrest] = useState(club.crestTemplateId);
  const [kit, setKit] = useState(club.kitPattern ?? 'plain');
  const [state, action, pending] = useActionState(saveClubLook, {});

  const pair = LOOK_OPTIONS.colors.find((c) => c.id === colors) ?? {
    primary: club.primaryColor,
    secondary: club.secondaryColor,
  };
  const open = (pack: 'crest_pack' | 'kit_pack' | null) =>
    pack === null || (pack === 'crest_pack' ? perks.crestPack : perks.kitPack);
  // A locked look may be tried on. It is saved only with its pack.
  const packOf = (
    list: readonly { id: string; pack: 'crest_pack' | 'kit_pack' | null }[],
    id: string,
  ) => list.find((item) => item.id === id)?.pack ?? null;
  const locked = [
    crest !== club.crestTemplateId && !open(packOf(LOOK_OPTIONS.crests, crest))
      ? 'Paczka herbów'
      : null,
    (colors !== startColors && !open(packOf(LOOK_OPTIONS.colors, colors))) ||
    (kit !== (club.kitPattern ?? 'plain') && !open(packOf(LOOK_OPTIONS.kits, kit)))
      ? 'Barwy i stroje'
      : null,
  ].filter((name) => name !== null);
  const crestUrl = (id: string) =>
    isCrestPattern(id)
      ? svgUrl(crestSvg(id, pair.primary, pair.secondary, club.shortName))
      : crestSrcByTemplateId(id);
  const changed =
    colors !== startColors ||
    crest !== club.crestTemplateId ||
    kit !== (club.kitPattern ?? 'plain');

  return (
    <div className="lf-tac">
      <header className="lf-tac__head">
        <p className="lf-tac__eyebrow">Klub</p>
        <h1 className="lf-tac__title">Wygląd klubu</h1>
        <p className="lf-tac__note">To tylko wygląd. Na mecze nie ma wpływu.</p>
      </header>

      <div className="lf-look__preview">
        <img src={crestUrl(crest)} alt={`Herb: ${club.name}`} />
        <img src={svgUrl(kitSvg(kit, pair.primary, pair.secondary))} alt="Strój klubu" />
      </div>

      <section className="lf-tac__block" aria-labelledby="lf-look-colors">
        <h2 id="lf-look-colors" className="lf-tac__label">
          Barwy
        </h2>
        <div className="lf-look__grid" role="group" aria-labelledby="lf-look-colors">
          {LOOK_OPTIONS.colors.map((c) => (
            <button
              key={c.id}
              type="button"
              className="lf-look__item"
              aria-pressed={colors === c.id}
              data-locked={!open(c.pack) || undefined}
              onClick={() => setColors(c.id)}
            >
              <span className="lf-look__pair" aria-hidden>
                <span style={{ background: c.primary }} />
                <span style={{ background: c.secondary }} />
              </span>
              {c.label}
              {open(c.pack) ? null : <span className="lf-look__tag">Paczka</span>}
            </button>
          ))}
        </div>
      </section>

      <section className="lf-tac__block" aria-labelledby="lf-look-crest">
        <h2 id="lf-look-crest" className="lf-tac__label">
          Herb
        </h2>
        <div className="lf-look__grid" role="group" aria-labelledby="lf-look-crest">
          {LOOK_OPTIONS.crests.map((c) => (
            <button
              key={c.id}
              type="button"
              className="lf-look__item"
              aria-pressed={crest === c.id}
              data-locked={!open(c.pack) || undefined}
              onClick={() => setCrest(c.id)}
            >
              <img src={crestUrl(c.id)} alt="" />
              {c.label}
              {open(c.pack) ? null : <span className="lf-look__tag">Paczka</span>}
            </button>
          ))}
        </div>
        {perks.crestPack ? null : (
          <p className="lf-tac__note">
            Herby z napisem „Paczka” możesz przymierzyć. Daje je{' '}
            <Link href="/shop">Paczka herbów</Link>.
          </p>
        )}
      </section>

      <section className="lf-tac__block" aria-labelledby="lf-look-kit">
        <h2 id="lf-look-kit" className="lf-tac__label">
          Strój
        </h2>
        <div className="lf-look__grid" role="group" aria-labelledby="lf-look-kit">
          {LOOK_OPTIONS.kits.map((k) => (
            <button
              key={k.id}
              type="button"
              className="lf-look__item"
              aria-pressed={kit === k.id}
              data-locked={!open(k.pack) || undefined}
              onClick={() => setKit(k.id)}
            >
              <img src={svgUrl(kitSvg(k.id, pair.primary, pair.secondary))} alt="" />
              {k.label}
              {open(k.pack) ? null : <span className="lf-look__tag">Paczka</span>}
            </button>
          ))}
        </div>
        {perks.kitPack ? null : (
          <p className="lf-tac__note">
            Barwy i stroje z napisem „Paczka” możesz przymierzyć. Daje je paczka{' '}
            <Link href="/shop">Barwy i stroje</Link>.
          </p>
        )}
      </section>

      {state.error ? <StateBanner tone="error">{state.error}</StateBanner> : null}
      {state.ok && !changed ? <StateBanner tone="info">Zapisano wygląd.</StateBanner> : null}
      <form action={action} className="lf-tac__form">
        <input type="hidden" name="colors" value={colors} />
        <input type="hidden" name="crest" value={crest} />
        <input type="hidden" name="kit" value={kit} />
        {locked.length > 0 ? (
          <>
            <p className="lf-tac__note">Ten wygląd wymaga: {locked.join(', ')}.</p>
            <Link href="/shop" className="lf-tac__primary lf-look__shop">
              Zobacz w sklepie
            </Link>
          </>
        ) : (
          <button type="submit" className="lf-tac__primary" disabled={pending || !changed}>
            {pending ? 'Zapisuję…' : 'Zapisz wygląd'}
          </button>
        )}
      </form>
    </div>
  );
}
