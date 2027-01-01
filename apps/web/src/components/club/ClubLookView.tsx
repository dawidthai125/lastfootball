'use client';

/* eslint-disable @next/next/no-img-element -- drawn in the browser from the chosen colours */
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
              disabled={!open(c.pack) && colors !== c.id}
              onClick={() => setColors(c.id)}
            >
              <span className="lf-look__pair" aria-hidden>
                <span style={{ background: c.primary }} />
                <span style={{ background: c.secondary }} />
              </span>
              {c.label}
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
              disabled={!open(c.pack) && club.crestTemplateId !== c.id}
              onClick={() => setCrest(c.id)}
            >
              <img src={crestUrl(c.id)} alt="" />
              {c.label}
            </button>
          ))}
        </div>
        {perks.crestPack ? null : (
          <p className="lf-tac__note">Zablokowane herby daje „Paczka herbów” w aplikacji.</p>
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
              disabled={!open(k.pack) && club.kitPattern !== k.id}
              onClick={() => setKit(k.id)}
            >
              <img src={svgUrl(kitSvg(k.id, pair.primary, pair.secondary))} alt="" />
              {k.label}
            </button>
          ))}
        </div>
        {perks.kitPack ? null : (
          <p className="lf-tac__note">
            Zablokowane barwy i stroje daje paczka „Barwy i stroje” w aplikacji.
          </p>
        )}
      </section>

      {state.error ? <StateBanner tone="error">{state.error}</StateBanner> : null}
      {state.ok && !changed ? <StateBanner tone="info">Zapisano wygląd.</StateBanner> : null}
      <form action={action} className="lf-tac__form">
        <input type="hidden" name="colors" value={colors} />
        <input type="hidden" name="crest" value={crest} />
        <input type="hidden" name="kit" value={kit} />
        <button type="submit" className="lf-tac__primary" disabled={pending || !changed}>
          {pending ? 'Zapisuję…' : 'Zapisz wygląd'}
        </button>
      </form>
    </div>
  );
}
