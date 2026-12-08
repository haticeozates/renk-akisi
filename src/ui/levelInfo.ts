import { getPackLevel, getPackLevelCount, PACK_LABELS, type PackKind } from '../game/packs';
import { TIER_LABELS, starsForMoves, type StarThresholds } from '../game/levelPack';
import { activePackOf, packSlot } from '../game/session';
import type { SaveData } from '../game/saveData';
import { countSolvedLevels } from '../game/packCompletion';

export interface LevelInfo {
  pack: PackKind;
  level: number;
  tierLabel: string;
  colors: number;
  emptyTubes: number;
  lockedTubes: number;
  /** Move count of the verified solution stored with the level. */
  solutionMoves: number;
  /** "en kısa çözüm" only when the generator proved it shortest. */
  solutionLabel: string;
  stars: StarThresholds;
}

export const getLevelInfo = (level: number, pack: PackKind = 'classic'): LevelInfo | null => {
  const definition = getPackLevel(pack, level);
  if (!definition) return null;
  return {
    pack,
    level,
    tierLabel: pack === 'flow' ? `${PACK_LABELS.flow} · ${TIER_LABELS[definition.tier]}` : TIER_LABELS[definition.tier],
    colors: definition.metrics.colors,
    emptyTubes: definition.metrics.emptyTubes,
    lockedTubes: definition.metrics.lockedTubes ?? 0,
    solutionMoves: definition.solutionMoves,
    solutionLabel: definition.solutionIsShortest ? 'en kısa çözüm' : 'doğrulanmış çözüm',
    stars: definition.stars,
  };
};

/** Info for the level that is open in the save's active pack. */
export const currentLevelInfo = (save: SaveData) => getLevelInfo(save.currentLevel, activePackOf(save));

/** Stars the current move count would earn if the board were solved now. */
export const projectedStars = (info: LevelInfo | null, moves: number) => (info ? starsForMoves(moves, info.stars) : 1);

/** Best stars per level of a pack, from its per-level records. */
export const starsByLevel = (save: SaveData, pack: PackKind = activePackOf(save)): Record<string, number> => {
  const stars: Record<string, number> = {};
  Object.entries(packSlot(save, pack).levelRecords).forEach(([level, record]) => {
    stars[level] = record.bestStars;
  });
  return stars;
};

/** Levels of a pack that were really solved (have a record). */
export const completedPackLevels = (save: SaveData, pack: PackKind) => countSolvedLevels(packSlot(save, pack).levelRecords, getPackLevelCount(pack));

export { getPackLevelCount };
