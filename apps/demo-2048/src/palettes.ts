import type { ThemeName } from '@games/ui';

export interface TileColors {
  bg: number;
  text: number;
}

export interface Palette {
  shadow: number;
  shadowAlpha: number;
  boardBg: number;
  cellBg: number;
  tiles: Record<number, TileColors>;
  /** Tiles above 2048 share this look. */
  superTile: TileColors;
  mergeFx: number;
  scoreText: number;
}

/** Canvas palette for the "cream" theme (matches tokens.css [data-theme="cream"]). */
export const CREAM: Palette = {
  shadow: 0x7a5c36,
  shadowAlpha: 0.14,
  boardBg: 0xb9aa99,
  cellBg: 0xcbbeb1,
  tiles: {
    2: { bg: 0xeee4da, text: 0x5c5146 },
    4: { bg: 0xe8dcc9, text: 0x5c5146 },
    8: { bg: 0xf2b179, text: 0xffffff },
    16: { bg: 0xf59563, text: 0xffffff },
    32: { bg: 0xf67c5f, text: 0xffffff },
    64: { bg: 0xf65e3b, text: 0xffffff },
    128: { bg: 0xedcf72, text: 0xffffff },
    256: { bg: 0xedcc61, text: 0xffffff },
    512: { bg: 0xedc850, text: 0xffffff },
    1024: { bg: 0xedc53f, text: 0xffffff },
    2048: { bg: 0xedc22e, text: 0xffffff },
  },
  superTile: { bg: 0x3c3a32, text: 0xffffff },
  mergeFx: 0xf59e0b,
  scoreText: 0xd97706,
};

/** Canvas palette for the "noir" theme (matches tokens.css [data-theme="noir"]). */
export const NOIR: Palette = {
  shadow: 0x000000,
  shadowAlpha: 0.5,
  boardBg: 0x1a202b,
  cellBg: 0x242c3a,
  tiles: {
    2: { bg: 0x2f3a4d, text: 0xe2e8f0 },
    4: { bg: 0x3a4a63, text: 0xe2e8f0 },
    8: { bg: 0x2563eb, text: 0xffffff },
    16: { bg: 0x3b82f6, text: 0xffffff },
    32: { bg: 0x06b6d4, text: 0x04212a },
    64: { bg: 0x14b8a6, text: 0x04211f },
    128: { bg: 0x22c55e, text: 0x052e16 },
    256: { bg: 0x84cc16, text: 0x1a2e05 },
    512: { bg: 0xeab308, text: 0x2a2002 },
    1024: { bg: 0xf97316, text: 0x2b0f02 },
    2048: { bg: 0xef4444, text: 0xffffff },
  },
  superTile: { bg: 0xf43f5e, text: 0xffffff },
  mergeFx: 0xfbbf24,
  scoreText: 0xfbbf24,
};

/** "mint" — fresh teal. */
export const MINT: Palette = {
  shadow: 0x0e5c52,
  shadowAlpha: 0.18,
  boardBg: 0x7fb3a6,
  cellBg: 0x9cc7bc,
  tiles: {
    2: { bg: 0xd9f2ea, text: 0x1c4a41 },
    4: { bg: 0xc3ebdf, text: 0x1c4a41 },
    8: { bg: 0x2dd4bf, text: 0x043d35 },
    16: { bg: 0x14b8a6, text: 0xffffff },
    32: { bg: 0x0d9488, text: 0xffffff },
    64: { bg: 0x0f766e, text: 0xffffff },
    128: { bg: 0xfbbf24, text: 0x422006 },
    256: { bg: 0xf59e0b, text: 0xffffff },
    512: { bg: 0xf97316, text: 0xffffff },
    1024: { bg: 0xea580c, text: 0xffffff },
    2048: { bg: 0xdc2626, text: 0xffffff },
  },
  superTile: { bg: 0x0f3d36, text: 0xffffff },
  mergeFx: 0x2dd4bf,
  scoreText: 0x0d9488,
};

/** "sakura" — sweet pink. */
export const SAKURA: Palette = {
  shadow: 0x7a2a4a,
  shadowAlpha: 0.16,
  boardBg: 0xe3afc0,
  cellBg: 0xefc6d3,
  tiles: {
    2: { bg: 0xfbe3ec, text: 0x6b3a4c },
    4: { bg: 0xf7d0de, text: 0x6b3a4c },
    8: { bg: 0xf472b6, text: 0xffffff },
    16: { bg: 0xec4899, text: 0xffffff },
    32: { bg: 0xdb2777, text: 0xffffff },
    64: { bg: 0xbe185d, text: 0xffffff },
    128: { bg: 0xf59e0b, text: 0xffffff },
    256: { bg: 0xf97316, text: 0xffffff },
    512: { bg: 0xef4444, text: 0xffffff },
    1024: { bg: 0xe11d48, text: 0xffffff },
    2048: { bg: 0x9d174d, text: 0xffffff },
  },
  superTile: { bg: 0x4a1d33, text: 0xffffff },
  mergeFx: 0xf472b6,
  scoreText: 0xdb2777,
};

/** "midnight" — cold indigo. */
export const MIDNIGHT: Palette = {
  shadow: 0x000000,
  shadowAlpha: 0.55,
  boardBg: 0x111c33,
  cellBg: 0x1a2946,
  tiles: {
    2: { bg: 0x263a5e, text: 0xdbe7ff },
    4: { bg: 0x32497a, text: 0xdbe7ff },
    8: { bg: 0x3b82f6, text: 0xffffff },
    16: { bg: 0x6366f1, text: 0xffffff },
    32: { bg: 0x8b5cf6, text: 0xffffff },
    64: { bg: 0xa855f7, text: 0xffffff },
    128: { bg: 0xec4899, text: 0xffffff },
    256: { bg: 0xf43f5e, text: 0xffffff },
    512: { bg: 0xf97316, text: 0xffffff },
    1024: { bg: 0xfbbf24, text: 0x2a1c02 },
    2048: { bg: 0xfde047, text: 0x2a2202 },
  },
  superTile: { bg: 0xfb7185, text: 0xffffff },
  mergeFx: 0x93c5fd,
  scoreText: 0x93c5fd,
};

/** "ember" — warm firelight. */
export const EMBER: Palette = {
  shadow: 0x000000,
  shadowAlpha: 0.55,
  boardBg: 0x2a1a15,
  cellBg: 0x36231c,
  tiles: {
    2: { bg: 0x483026, text: 0xf5d9c8 },
    4: { bg: 0x5c3b2c, text: 0xf5d9c8 },
    8: { bg: 0xc2410c, text: 0xffffff },
    16: { bg: 0xea580c, text: 0xffffff },
    32: { bg: 0xf97316, text: 0xffffff },
    64: { bg: 0xfb923c, text: 0x2b1204 },
    128: { bg: 0xf59e0b, text: 0x2b1502 },
    256: { bg: 0xfbbf24, text: 0x2b1d02 },
    512: { bg: 0xfacc15, text: 0x2b2202 },
    1024: { bg: 0xfde047, text: 0x2b2602 },
    2048: { bg: 0xfef08a, text: 0x2b2602 },
  },
  superTile: { bg: 0xef4444, text: 0xffffff },
  mergeFx: 0xfca5a5,
  scoreText: 0xfdba74,
};

export const PALETTES: Record<ThemeName, Palette> = {
  cream: CREAM,
  noir: NOIR,
  mint: MINT,
  sakura: SAKURA,
  midnight: MIDNIGHT,
  ember: EMBER,
};

export function paletteFor(theme: ThemeName): Palette {
  return PALETTES[theme] ?? CREAM;
}

export function tileColors(palette: Palette, value: number): TileColors {
  return palette.tiles[value] ?? palette.superTile;
}