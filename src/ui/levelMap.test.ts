import { describe, expect, it } from 'vitest';
import { getLevelMap } from './levelMap';
import { createDefaultSave, type SaveData } from '../game/saveData';
import { applyPour, installLevel, switchPack } from '../game/session';
import { getPackBoard, getPackLevel } from '../game/packs';

const solveCurrent = (save: SaveData) => {
  const level = getPackLevel(save.activePack ?? 'classic', save.currentLevel)!;
  return level.solution.reduce((current, move) => applyPour(current, move.from, move.to).save, save);
};

describe('level map', () => {
  it('shows all 100 classic levels in tier sections', () => {
    const map = getLevelMap(createDefaultSave(), 'classic');
    expect(map.total).toBe(100);
    expect(map.sections.flatMap(section => section.nodes)).toHaveLength(100);
    expect(map.sections.map(section => section.label)).toEqual(['Öğretici', 'Kolay', 'Orta', 'Zor', 'Uzman', 'Usta']);
    expect(map.sections[0].nodes.map(node => node.level)).toEqual([1, 2, 3, 4, 5]);
  });

  it('tells complete, current, open and locked levels apart', () => {
    let save = installLevel(createDefaultSave(), 1, getPackBoard('classic', 1)!);
    save = solveCurrent(save);
    save = { ...save, currentLevel: 2, session: null };
    const nodes = getLevelMap(save, 'classic').sections.flatMap(section => section.nodes);
    expect(nodes[0]).toMatchObject({ level: 1, status: 'complete' });
    expect(nodes[0].stars).toBeGreaterThan(0);
    expect(nodes[1]).toMatchObject({ level: 2, status: 'current' });
    expect(nodes[2]).toMatchObject({ level: 3, status: 'locked' });
    expect(getLevelMap(save, 'classic')).toMatchObject({ solved: 1, currentLevel: 2 });
  });

  it('keeps a separate map for Akış Kilidi, read from its own progress', () => {
    let save = installLevel(createDefaultSave(), 1, getPackBoard('classic', 1)!);
    save = solveCurrent(save);
    const flow = getLevelMap(save, 'flow');
    expect(flow.total).toBe(10);
    expect(flow.solved).toBe(0);
    expect(flow.sections.flatMap(section => section.nodes)[0].status).toBe('current');

    // Playing the flow pack does not change the classic map.
    let flowSave = switchPack(save, 'flow');
    flowSave = solveCurrent(installLevel(flowSave, 1, getPackBoard('flow', 1)!));
    expect(getLevelMap(flowSave, 'flow').solved).toBe(1);
    expect(getLevelMap(flowSave, 'classic')).toMatchObject({ solved: 1, total: 100 });
  });
});
