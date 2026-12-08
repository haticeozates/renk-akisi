import { isTubeLocked, type ColorId, type GameState } from './waterSort';

/**
 * Colour-blind support: every liquid colour has a name and a distinct shape.
 * The shapes are simple geometric paths drawn for this game (24×24 view box).
 */
export type SymbolShape = 'circle' | 'triangle' | 'square' | 'diamond' | 'star' | 'plus' | 'hexagon' | 'wave';

export interface ColorIdentity {
  name: string;
  shape: SymbolShape;
  /** Short word for the shape, read together with the colour name. */
  shapeName: string;
}

export const COLOR_IDENTITY: Record<string, ColorIdentity> = {
  coral: { name: 'mercan', shape: 'circle', shapeName: 'daire' },
  sky: { name: 'gök', shape: 'triangle', shapeName: 'üçgen' },
  mint: { name: 'nane', shape: 'square', shapeName: 'kare' },
  sun: { name: 'güneş', shape: 'diamond', shapeName: 'baklava' },
  grape: { name: 'üzüm', shape: 'star', shapeName: 'yıldız' },
  rose: { name: 'gül', shape: 'plus', shapeName: 'artı' },
  teal: { name: 'deniz', shape: 'hexagon', shapeName: 'altıgen' },
  amber: { name: 'kehribar', shape: 'wave', shapeName: 'dalga' },
};

export const SYMBOL_PATHS: Record<SymbolShape, string> = {
  circle: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z',
  triangle: 'M12 3.5 21 19.5H3z',
  square: 'M5 5h14v14H5z',
  diamond: 'M12 2.5 21.5 12 12 21.5 2.5 12z',
  star: 'M12 2.8l2.6 6 6.5.5-5 4.2 1.6 6.4L12 16.4l-5.7 3.5 1.6-6.4-5-4.2 6.5-.5z',
  plus: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  hexagon: 'M7 3.5h10l5 8.5-5 8.5H7l-5-8.5z',
  wave: 'M2.5 9.5c3-3.5 6-3.5 9.5 0s6.5 3.5 9.5 0v5c-3 3.5-6 3.5-9.5 0s-6.5-3.5-9.5 0z',
};

export const colorName = (color: ColorId) => COLOR_IDENTITY[color]?.name ?? color;

/** "nane (kare)" when symbols are on, so the spoken name matches what is drawn. */
export const colorLabel = (color: ColorId, withShape: boolean) => {
  const identity = COLOR_IDENTITY[color];
  if (!identity) return color;
  return withShape ? `${identity.name} (${identity.shapeName})` : identity.name;
};

/** Groups equal neighbours: ['mint','mint','sky'] → "2 nane, 1 gök". */
const runs = (colors: ColorId[], withShape: boolean) => {
  const parts: string[] = [];
  let index = 0;
  while (index < colors.length) {
    let end = index;
    while (end + 1 < colors.length && colors[end + 1] === colors[index]) end += 1;
    parts.push(`${end - index + 1} ${colorLabel(colors[index], withShape)}`);
    index = end + 1;
  }
  return parts.join(', ');
};

export const isTubeComplete = (tube: ColorId[], capacity: number) => tube.length === capacity && tube.every(color => color === tube[0]);

/**
 * What a screen reader says for one tube: its number, its layers from the
 * bottom to the top, free space, completion and lock state.
 */
export const describeTube = (state: GameState, index: number, options: { withShape?: boolean; selected?: boolean } = {}) => {
  const tube = state.tubes[index];
  const withShape = options.withShape ?? false;
  const parts = [`Tüp ${index + 1}/${state.tubes.length}`];
  if (tube.length === 0) parts.push('boş');
  else parts.push(`alttan üste: ${runs(tube, withShape)}`);
  const free = state.capacity - tube.length;
  if (tube.length > 0) parts.push(free > 0 ? `${free} boş yer` : 'dolu');
  if (isTubeComplete(tube, state.capacity)) parts.push('tamamlandı');
  const key = state.locks?.[index];
  if (key) {
    parts.push(isTubeLocked(state, index)
      ? `kilitli: ${colorLabel(key, withShape)} rengiyle dolu bir tüp tamamlanınca açılır`
      : `kilit açık (${colorLabel(key, withShape)})`);
  }
  if (options.selected) parts.push('seçili');
  return parts.join('; ');
};
