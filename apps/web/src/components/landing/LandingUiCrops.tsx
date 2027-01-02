import Image from 'next/image';

/** Real screens of the game on a phone, taken on a test club. */
const SCREENS = [
  {
    src: '/assets/landing/hub.webp',
    caption: 'Gabinet',
    alt: 'Gabinet menedżera z najbliższym meczem ligowym i zadaniami na tydzień',
  },
  {
    src: '/assets/landing/tactics.webp',
    caption: 'Taktyka',
    alt: 'Ustawienie 4-4-2 na boisku i nastawienie na początek meczu',
  },
  {
    src: '/assets/landing/look.webp',
    caption: 'Wygląd klubu',
    alt: 'Herb, koszulka i pary barw klubu do wyboru',
  },
] as const;

export function LandingUiCrops() {
  return (
    <div className="lf-landing__showcase-grid">
      {SCREENS.map((screen) => (
        <figure key={screen.src} className="lf-landing__crop">
          <figcaption className="lf-landing__crop-caption">{screen.caption}</figcaption>
          <Image
            src={screen.src}
            alt={screen.alt}
            width={780}
            height={1560}
            sizes="(max-width: 767px) 80vw, 320px"
            className="lf-landing__screen"
          />
        </figure>
      ))}
    </div>
  );
}

/** Compact scorebug used inside Match Experience band. */
export function LandingScorebugCrop() {
  return (
    <div className="lf-landing__scorebug" aria-hidden>
      <span className="lf-landing__scorebug-chip">
        <span className="lf-landing__scorebug-dot" />
        Na żywo
      </span>
      <div className="lf-landing__scorebug-line">
        <span>Twój klub</span>
        <strong>2 – 1</strong>
        <span>FC Rivale</span>
      </div>
      <span className="lf-landing__scorebug-min">78′</span>
    </div>
  );
}
