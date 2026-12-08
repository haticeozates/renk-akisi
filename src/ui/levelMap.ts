import { getLevelNodes } from '../game/levelProgress';
import { TIER_LABELS } from '../game/levelPack';
import { getPackLevel, getPackLevelCount, type PackKind } from '../game/packs';
import { packSlot } from '../game/session';
import type { SaveData } from '../game/saveData';
import type { LevelMapSection } from '../components/LevelMapModal';
import { completedPackLevels, starsByLevel } from './levelInfo';

export interface LevelMapData {
  sections: LevelMapSection[];
  solved: number;
  total: number;
  stars: number;
  currentLevel: number;
}

/**
 * The whole map of one pack (all 100 classic levels, or the 10 Akış Kilidi
 * levels), from that pack's own progress, grouped into tier sections.
 */
export const getLevelMap = (save: SaveData, pack: PackKind): LevelMapData => {
  const slot = packSlot(save, pack);
  const total = getPackLevelCount(pack);
  const stars = starsByLevel(save, pack);
  const nodes = getLevelNodes({
    currentLevel: slot.currentLevel,
    completed: slot.completed,
    bestMoves: slot.bestMoves,
    count: total,
    stars,
    maxLevel: total,
  });
  const sections: LevelMapSection[] = [];
  nodes.forEach((node) => {
    const tier = getPackLevel(pack, node.level)?.tier ?? 'master';
    const last = sections.at(-1);
    if (last && last.tier === tier) last.nodes.push(node);
    else sections.push({ tier, label: TIER_LABELS[tier], nodes: [node] });
  });
  return {
    sections,
    solved: completedPackLevels(save, pack),
    total,
    stars: Object.values(stars).reduce((sum, value) => sum + value, 0),
    currentLevel: slot.currentLevel,
  };
};
