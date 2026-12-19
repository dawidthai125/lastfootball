/** Colours and spacing of the site: `apps/web/src/app/globals.css`. */
export const color = {
  bg: '#07111c',
  raised: '#0c1824',
  panel: '#0e1a28',
  inset: '#0a121c',
  border: '#2a3a4f',
  text: '#edf2f8',
  secondary: '#c5d0de',
  muted: '#8494a8',
  gold: '#c9a85c',
  onGold: '#12100a',
  ok: '#5a9e6f',
  warn: '#c4a035',
  /** Lighter than on the site: small text needs 4.5:1 on the panel. */
  danger: '#e08080',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export const font = {
  heading: 'Archivo_700Bold',
  body: 'SourceSans3_400Regular',
  bold: 'SourceSans3_600SemiBold',
} as const;

/** The smallest touch target, in dp. */
export const TOUCH = 48;
