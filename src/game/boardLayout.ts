/**
 * Tube layout for the board: picks the number of rows that gives the largest
 * tubes that still fit the available area, so a 5-tube tutorial and an
 * 11-tube late level both stay centred and on screen at any phone size.
 */
export interface BoardLayout {
  rows: number;
  columns: number;
  tubeWidth: number;
  tubeHeight: number;
  gap: number;
  rowGap: number;
  /** Width of one full row, used to centre the rows. */
  rowWidth: number;
}

export interface BoardLayoutOptions {
  /**
   * Smallest touch width of a tube cell. The tap target is the tube plus the
   * gap beside it, so the drawn glass may be a little narrower.
   */
  minTouchWidth?: number;
  /** Fewer rows are preferred while tubes stay at least this wide. */
  comfortableTubeWidth?: number;
  maxTubeWidth?: number;
  maxRows?: number;
}

/** Tube height relative to its width, for a given capacity. */
export const tubeAspect = (capacity: number) => 0.62 * capacity + 0.45;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const getBoardLayout = (
  tubeCount: number,
  capacity: number,
  width: number,
  height: number,
  { minTouchWidth = 44, comfortableTubeWidth = 54, maxTubeWidth = 74, maxRows = 4 }: BoardLayoutOptions = {},
): BoardLayout => {
  const count = Math.max(1, tubeCount);
  const aspect = tubeAspect(capacity);
  const gap = clamp(Math.round(width * 0.035), 8, 18);
  // Room above every row for the lifted (selected) tube.
  const rowGap = gap + 22;
  let best: BoardLayout | null = null;
  let firstComfortable: BoardLayout | null = null;
  let bestTouchable: BoardLayout | null = null;

  for (let rows = 1; rows <= Math.min(maxRows, count); rows += 1) {
    const columns = Math.ceil(count / rows);
    const byWidth = (width - gap * (columns - 1)) / columns;
    const byHeight = (height - rowGap * (rows - 1)) / rows / aspect;
    const tubeWidth = Math.floor(Math.min(maxTubeWidth, byWidth, byHeight) * 10) / 10;
    if (tubeWidth <= 0) continue;
    const layout: BoardLayout = {
      rows,
      columns,
      tubeWidth,
      tubeHeight: Math.round(tubeWidth * aspect * 10) / 10,
      gap,
      rowGap,
      rowWidth: Math.round((columns * tubeWidth + gap * (columns - 1)) * 10) / 10,
    };
    if (!best || layout.tubeWidth > best.tubeWidth) best = layout;
    if (!firstComfortable && layout.tubeWidth >= comfortableTubeWidth) firstComfortable = layout;
    if (layout.tubeWidth + gap >= minTouchWidth && (!bestTouchable || layout.tubeWidth > bestTouchable.tubeWidth)) bestTouchable = layout;
  }

  return firstComfortable ?? bestTouchable ?? best ?? {
    rows: 1, columns: count, tubeWidth: minTouchWidth - gap, tubeHeight: (minTouchWidth - gap) * aspect, gap, rowGap, rowWidth: width,
  };
};
