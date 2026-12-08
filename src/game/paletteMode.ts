export type PaletteMode = 'vivid' | 'pastel';

export const deserializePaletteMode = (value: string | null): PaletteMode => (
  value === 'pastel' || value === 'vivid' ? value : 'vivid'
);

export const serializePaletteMode = (mode: PaletteMode) => mode;
