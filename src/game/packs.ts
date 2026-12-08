import classicRaw from '../levels/classicPack.json';
import flowRaw from '../levels/flowLockPack.json';
import { cloneState, pour, type GameState, type Move } from './waterSort';
import type { LevelDefinition, StoredPack } from './levelPack';

/** The two level packs. Their progress is kept apart in the save. */
export type PackKind = 'classic' | 'flow';

export const PACK_KINDS: readonly PackKind[] = ['classic', 'flow'];

export const PACK_LABELS: Record<PackKind, string> = {
  classic: 'Klasik',
  flow: 'Akış Kilidi',
};

const expandSolution = (board: GameState, pairs: Array<[number, number]>): Move[] => {
  let state = board;
  return pairs.map(([from, to]) => {
    const result = pour(state, from, to);
    state = result.state;
    return { from, to, moved: result.moved };
  });
};

const loadPack = (raw: StoredPack) => ({
  id: raw.packId,
  levels: raw.levels.map((level): LevelDefinition => {
    const board: GameState = {
      capacity: level.capacity,
      tubes: level.board.map(tube => [...tube]),
      ...(level.locks ? { locks: [...level.locks] } : {}),
    };
    return { ...level, board, solution: expandSolution(board, level.solution) };
  }),
});

const PACKS: Record<PackKind, { id: string; levels: LevelDefinition[] }> = {
  classic: loadPack(classicRaw as StoredPack),
  flow: loadPack(flowRaw as StoredPack),
};

export const getPackId = (kind: PackKind) => PACKS[kind].id;

export const getPackLevelCount = (kind: PackKind) => PACKS[kind].levels.length;

export const getPackLevel = (kind: PackKind, number: number): LevelDefinition | null => (
  PACKS[kind].levels[number - 1] ?? null
);

export const getAllPackLevels = (kind: PackKind): readonly LevelDefinition[] => PACKS[kind].levels;

/** A fresh copy of the level's start board. */
export const getPackBoard = (kind: PackKind, number: number): GameState | null => {
  const level = getPackLevel(kind, number);
  return level ? cloneState(level.board) : null;
};
