export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PourStreamGeometry {
  left: number;
  top: number;
  width: number;
  angleRad: number;
  arcHeight: number;
}

export const getPourStreamGeometry = (board: RectLike, from: RectLike, to: RectLike): PourStreamGeometry => {
  const fromX = from.left + from.width / 2 - board.left;
  const fromY = from.top + from.height * 0.1 - board.top;
  const toX = to.left + to.width / 2 - board.left;
  const toY = to.top + to.height * 0.1 - board.top;
  const dx = toX - fromX;
  const dy = toY - fromY;

  return {
    left: fromX,
    top: fromY,
    width: Math.hypot(dx, dy),
    angleRad: Math.atan2(dy, dx),
    arcHeight: Math.max(22, Math.min(46, Math.hypot(dx, dy) * 0.22)),
  };
};

/**
 * Where the source tube travels for a pour: it rises beside the target and
 * tilts until its mouth sits just above the target's mouth (rotation is
 * around the tube's centre). The stream then falls straight down from that
 * mouth to the new liquid surface of the target.
 */
export interface PourMotion {
  dx: number;
  dy: number;
  tiltDeg: number;
  stream: { left: number; top: number; height: number };
}

export const POUR_TILT_DEG = 72;
/** Gap between the tilted mouth and the target's mouth. */
const MOUTH_GAP = 10;

export const getPourMotion = (
  board: RectLike,
  from: RectLike,
  to: RectLike,
  targetFillAfter: number,
  capacity: number,
): PourMotion => {
  const toRight = to.left + to.width / 2 >= from.left + from.width / 2;
  const theta = (toRight ? 1 : -1) * POUR_TILT_DEG * (Math.PI / 180);
  const half = from.height / 2;
  const mouthX = to.left + to.width / 2;
  const mouthY = to.top - MOUTH_GAP;
  // Centre of the rotated source so that its mouth lands on (mouthX, mouthY).
  const centreX = mouthX - half * Math.sin(theta);
  const centreY = mouthY + half * Math.cos(theta);
  const dx = centreX - (from.left + from.width / 2);
  const dy = centreY - (from.top + half);
  // The glass body starts a little below the tube's top edge; fill grows from its bottom.
  const glassTop = to.top + to.height * 0.06;
  const glassHeight = to.height * 0.92;
  const free = Math.max(0, Math.min(1, 1 - targetFillAfter / Math.max(1, capacity)));
  const surface = glassTop + glassHeight * free;
  return {
    dx: Math.round(dx * 10) / 10,
    dy: Math.round(dy * 10) / 10,
    tiltDeg: (toRight ? 1 : -1) * POUR_TILT_DEG,
    stream: {
      left: Math.round((mouthX - board.left) * 10) / 10,
      top: Math.round((mouthY - board.top) * 10) / 10,
      height: Math.max(8, Math.round((surface - mouthY) * 10) / 10),
    },
  };
};
