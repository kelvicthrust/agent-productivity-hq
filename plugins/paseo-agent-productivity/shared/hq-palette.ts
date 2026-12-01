import { darkPalette, lightPalette, type Palette } from './reporting-palette.ts';

function drawingPalette(colors: Palette) {
  return {
    ...colors,
    ink: colors.text,
    'ink-muted': colors['text-muted'],
    'critter-ink': lightPalette.text,
    sunken: colors['surface-sunken'],
    white: lightPalette.surface,
  };
}

export const hqPalettes = {
  light: drawingPalette(lightPalette),
  dark: drawingPalette(darkPalette),
};
