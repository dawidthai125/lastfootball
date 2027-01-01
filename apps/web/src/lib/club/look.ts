import { CREST_TEMPLATES, COLOR_PRESETS, type ColorPreset } from '@/lib/club/catalog';
import type { OwnerPerks } from '@/lib/shop/perks';

/** Drawn crests and shirts. Looks only: nothing here reaches a match. */
export const KIT_PATTERNS = {
  plain: 'Gładka',
  stripes: 'Pasy pionowe',
  hoops: 'Pasy poziome',
  halves: 'Połówki',
  sash: 'Szarfa',
  sleeves: 'Inne rękawy',
  chest: 'Pas na piersi',
  checks: 'Szachownica',
} as const;
export type KitPattern = keyof typeof KIT_PATTERNS;

export const CREST_PATTERNS = {
  'x-stripes': 'Pasy',
  'x-hoops': 'Obręcze',
  'x-halves': 'Połówki',
  'x-quarters': 'Ćwiartki',
  'x-sash': 'Szarfa',
  'x-chevron': 'Jodła',
  'x-cross': 'Krzyż',
  'x-rays': 'Promienie',
  'x-waves': 'Fale',
  'x-checks': 'Szachownica',
  'x-star': 'Gwiazda',
  'x-ring': 'Okrągły',
} as const;
export type CrestPattern = keyof typeof CREST_PATTERNS;

/** More colour pairs of the kit pack. */
export const EXTRA_COLORS: readonly ColorPreset[] = [
  { id: 'sky-white', label: 'Niebo', primary: '#2F7FC1', secondary: '#FFFFFF' },
  { id: 'red-white', label: 'Biało-czerwoni', primary: '#C8202F', secondary: '#FFFFFF' },
  { id: 'black-white', label: 'Klasyk', primary: '#15171A', secondary: '#FFFFFF' },
  { id: 'black-yellow', label: 'Osa', primary: '#15171A', secondary: '#F2C400' },
  { id: 'red-black', label: 'Żar', primary: '#B01E28', secondary: '#15171A' },
  { id: 'blue-yellow', label: 'Lato', primary: '#1746A2', secondary: '#F5CE2E' },
  { id: 'green-white', label: 'Łąka', primary: '#0F7A43', secondary: '#FFFFFF' },
  { id: 'claret-sky', label: 'Burza', primary: '#6B1D33', secondary: '#8EC5E8' },
  { id: 'orange-navy', label: 'Zachód', primary: '#E0661B', secondary: '#12233F' },
  { id: 'purple-white', label: 'Fiolet', primary: '#5B2A86', secondary: '#FFFFFF' },
  { id: 'teal-coral', label: 'Laguna', primary: '#0E6E74', secondary: '#FF7F66' },
  { id: 'white-navy', label: 'Śnieg', primary: '#F4F6F8', secondary: '#1B2A49' },
];

const HEX = /^#[0-9A-Fa-f]{6}$/;
const colour = (value: string | null | undefined, fallback: string) =>
  value && HEX.test(value) ? value : fallback;

const has = <T extends object>(map: T, key: string): key is string & keyof T =>
  Object.hasOwn(map, key);

export const isCrestPattern = (id: string): id is CrestPattern => has(CREST_PATTERNS, id);
export const isKitPattern = (id: string): id is KitPattern => has(KIT_PATTERNS, id);

/** Dark or light letters, whichever reads better on this colour. */
function ink(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as [
    number,
    number,
    number,
  ];
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#10151C' : '#FFFFFF';
}

const rects = (list: readonly (readonly [number, number, number, number])[], fill: string) =>
  list
    .map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`)
    .join('');

function crestField(pattern: CrestPattern, second: string): string {
  const path = (d: string) => `<path d="${d}" fill="${second}"/>`;
  switch (pattern) {
    case 'x-stripes':
      return rects(
        [24, 48, 72].map((x) => [x, 0, 12, 128] as const),
        second,
      );
    case 'x-hoops':
      return rects(
        [22, 46, 70, 94].map((y) => [0, y, 112, 12] as const),
        second,
      );
    case 'x-halves':
      return rects([[56, 0, 56, 128]], second);
    case 'x-quarters':
      return rects(
        [
          [56, 0, 56, 60],
          [0, 60, 56, 68],
        ],
        second,
      );
    case 'x-sash':
      return path('M0 88 L0 58 L112 6 L112 36 Z');
    case 'x-chevron':
      return [24, 54, 84]
        .map((y) =>
          path(`M0 ${y} L56 ${y + 26} L112 ${y} L112 ${y + 13} L56 ${y + 39} L0 ${y + 13} Z`),
        )
        .join('');
    case 'x-cross':
      return rects(
        [
          [48, 0, 16, 128],
          [0, 48, 112, 16],
        ],
        second,
      );
    case 'x-rays':
      return Array.from({ length: 8 }, (_, n) => {
        const at = (turn: number) => {
          const angle = (turn * Math.PI) / 8;
          return `${(56 + 130 * Math.cos(angle)).toFixed(1)} ${(62 + 130 * Math.sin(angle)).toFixed(1)}`;
        };
        return path(`M56 62 L${at(n * 2)} L${at(n * 2 + 1)} Z`);
      }).join('');
    case 'x-waves':
      return [34, 64, 94]
        .map((y) =>
          path(
            `M0 ${y} Q14 ${y - 12} 28 ${y} T56 ${y} T84 ${y} T112 ${y} L112 ${y + 11} Q98 ${y + 23} 84 ${y + 11} T56 ${y + 11} T28 ${y + 11} T0 ${y + 11} Z`,
          ),
        )
        .join('');
    case 'x-checks':
      return rects(
        Array.from({ length: 30 }, (_, n) => [n % 5, Math.floor(n / 5)] as const)
          .filter(([x, y]) => (x + y) % 2 === 0)
          .map(([x, y]) => [x * 22.4, y * 22.4, 22.4, 22.4] as const),
        second,
      );
    case 'x-star':
      return path(
        'M56 8 L61 22 L76 22 L64 31 L68 45 L56 37 L44 45 L48 31 L36 22 L51 22 Z M0 92 L112 92 L112 128 L0 128 Z',
      );
    case 'x-ring':
      return `<circle cx="56" cy="60" r="42" fill="none" stroke="${second}" stroke-width="9"/>`;
  }
}

const SHIELD = 'M8 8 H104 V66 C104 94 82 112 56 122 C30 112 8 94 8 66 Z';
const ROUND = 'M56 6 A54 54 0 1 1 55.9 6 Z';

/** A crest in the colours of the club, with its short name. Safe text only. */
export function crestSvg(
  pattern: CrestPattern,
  primary: string | null | undefined,
  secondary: string | null | undefined,
  shortName: string | null | undefined,
): string {
  const first = colour(primary, '#1F5C38');
  const second = colour(secondary, '#C4A35A');
  const text = (shortName ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  const shape = pattern === 'x-ring' ? ROUND : SHIELD;
  const size = text.length > 3 ? 24 : 28;
  const plate = text
    ? `<rect x="16" y="46" width="80" height="34" rx="6" fill="${first}" stroke="${second}" stroke-width="3"/>` +
      `<text x="56" y="${63 + size * 0.36}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="${size}" fill="${ink(first)}">${text}</text>`
    : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 128" width="112" height="128">` +
    `<defs><clipPath id="c"><path d="${shape}"/></clipPath></defs>` +
    `<g clip-path="url(#c)"><rect width="112" height="128" fill="${first}"/>${crestField(pattern, second)}${plate}</g>` +
    `<path d="${shape}" fill="none" stroke="${second}" stroke-width="5"/></svg>`
  );
}

const BODY = 'M38 14 L50 20 Q60 26 70 20 L82 14 L82 112 L38 112 Z';
const SLEEVES = 'M38 14 L10 34 L20 56 L38 46 Z M82 14 L110 34 L100 56 L82 46 Z';

/** The shirt of the club. */
export function kitSvg(
  pattern: string | null | undefined,
  primary: string | null | undefined,
  secondary: string | null | undefined,
): string {
  const first = colour(primary, '#1F5C38');
  const second = colour(secondary, '#C4A35A');
  const fields: Readonly<Record<KitPattern, string>> = {
    plain: '',
    stripes: rects(
      [42, 56, 70].map((x) => [x, 0, 7, 120] as const),
      second,
    ),
    hoops: rects(
      [32, 52, 72, 92].map((y) => [30, y, 60, 9] as const),
      second,
    ),
    halves: rects([[60, 0, 40, 120]], second),
    sash: `<path d="M38 88 L38 70 L82 22 L82 40 Z" fill="${second}"/>`,
    sleeves: '',
    chest: rects([[30, 46, 60, 18]], second),
    checks: rects(
      Array.from({ length: 36 }, (_, n) => [n % 4, Math.floor(n / 4)] as const)
        .filter(([x, y]) => (x + y) % 2 === 0)
        .map(([x, y]) => [38 + x * 11, 14 + y * 11, 11, 11] as const),
      second,
    ),
  };
  const kit: KitPattern = pattern && isKitPattern(pattern) ? pattern : 'plain';
  const edge = ink(first) === '#FFFFFF' ? '#FFFFFF' : '#10151C';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">` +
    `<defs><clipPath id="k"><path d="${BODY}"/></clipPath></defs>` +
    `<path d="${SLEEVES}" fill="${kit === 'sleeves' ? second : first}"/>` +
    `<g clip-path="url(#k)"><rect width="120" height="120" fill="${first}"/>${fields[kit]}</g>` +
    `<path d="M50 20 Q60 26 70 20" fill="none" stroke="${second}" stroke-width="5"/>` +
    `<path d="${BODY} ${SLEEVES}" fill="none" stroke="${edge}" stroke-opacity="0.45" stroke-width="2"/></svg>`
  );
}

export const svgUrl = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;

export type ClubLook = {
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly crestTemplateId: string;
  readonly kitPattern?: string;
};

export type LookChoice = { readonly colors: string; readonly crest: string; readonly kit: string };

type Pack = 'crest_pack' | 'kit_pack';
export type LookOption = {
  readonly id: string;
  readonly label: string;
  readonly pack: Pack | null;
};

/** Everything that can be worn, and which pack it belongs to. */
export const LOOK_OPTIONS = {
  colors: [
    ...COLOR_PRESETS.map((c) => ({ ...c, pack: null })),
    ...EXTRA_COLORS.map((c) => ({ ...c, pack: 'kit_pack' as Pack })),
  ],
  crests: [
    ...CREST_TEMPLATES.map((c) => ({ id: c.id as string, label: c.label, pack: null })),
    ...Object.entries(CREST_PATTERNS).map(([id, label]) => ({
      id,
      label: label as string,
      pack: 'crest_pack' as Pack,
    })),
  ],
  kits: Object.entries(KIT_PATTERNS).map(([id, label]) => ({
    id,
    label: label as string,
    pack: id === 'plain' ? null : ('kit_pack' as Pack),
  })),
} as const;

/** `same` = the club already wears it, so it may stay also after a refund of the pack. */
function locked(pack: Pack | null, perks: OwnerPerks): boolean {
  return (pack === 'crest_pack' && !perks.crestPack) || (pack === 'kit_pack' && !perks.kitPack);
}

/** Checks a choice against the packs of the owner. */
export function resolveLook(
  choice: LookChoice,
  now: ClubLook,
  perks: OwnerPerks,
): { readonly look: ClubLook } | { readonly error: string } {
  const colors =
    choice.colors === 'current'
      ? { primary: now.primaryColor, secondary: now.secondaryColor, pack: null }
      : LOOK_OPTIONS.colors.find((c) => c.id === choice.colors);
  const crest = LOOK_OPTIONS.crests.find((c) => c.id === choice.crest);
  const kit = LOOK_OPTIONS.kits.find((k) => k.id === choice.kit);
  if (!colors || !crest || !kit) return { error: 'Wybierz wygląd z listy.' };
  if (
    locked(colors.pack, perks) ||
    (crest.id !== now.crestTemplateId && locked(crest.pack, perks)) ||
    (kit.id !== now.kitPattern && locked(kit.pack, perks))
  ) {
    return { error: 'Ten wygląd należy do paczki z aplikacji, której jeszcze nie masz.' };
  }
  return {
    look: {
      primaryColor: colors.primary,
      secondaryColor: colors.secondary,
      crestTemplateId: crest.id,
      kitPattern: kit.id,
    },
  };
}
