import {
  addExtraTube,
  cloneState,
  getCompletedTubeCount,
  getExactStateKey,
  isSolved,
  pour,
  type ColorId,
  type GameState,
  type PourResult,
} from './waterSort';
import { claimLevelReward, type BoosterReward } from './levelReward';
import { claimDailyReward, createTodayKey, getDailySnapshot, recordDailySolve } from './dailyProgress';
import { canOpenLevel } from './levelProgress';
import { isPackFullySolved, missingLevels } from './packCompletion';
import { calculateLeaderboardScore } from './leaderboardScore';
import {
  MAX_HISTORY,
  NO_ASSISTS,
  usedAssists,
  type AssistUsage,
  type CompletionSummary,
  type GameSession,
  type LevelRecord,
  type PackSlot,
  type SaveData,
} from './saveData';
import { getPackId, getPackLevel, getPackLevelCount, type PackKind } from './packs';
import { STAR_LABELS, starsForMoves } from './levelPack';

/** At most one extra tube per run of a level. */
export const MAX_EXTRA_TUBES_PER_LEVEL = 1;

/*
 * Pure game actions on the save document. Every function returns a new save
 * (or the same object when nothing changed) plus an event the UI turns into
 * sound, animation and messages. Nothing here touches React or storage.
 */

export type PourEvent =
  | { type: 'ignored' }
  | { type: 'invalid'; reason: NonNullable<PourResult['reason']> }
  | { type: 'reverse-blocked' }
  | { type: 'poured'; from: number; to: number; color: ColorId; moved: number; completedTube: boolean }
  | { type: 'solved'; from: number; to: number; color: ColorId; moved: number; summary: CompletionSummary };

export interface ActionResult<E> {
  save: SaveData;
  event: E;
}

const addReward = (credits: BoosterReward, reward: BoosterReward): BoosterReward => ({
  hints: credits.hints + reward.hints,
  undos: credits.undos + reward.undos,
  tubes: credits.tubes + reward.tubes,
});

/** The pack whose progress is in the top-level fields of the save. */
export const activePackOf = (save: SaveData): PackKind => save.activePack ?? 'classic';

export const createSession = (level: number, state: GameState, pack: PackKind = 'classic'): GameSession => ({
  level,
  levelId: getPackLevel(pack, level)?.id,
  assists: { ...NO_ASSISTS },
  initialState: cloneState(state),
  state,
  history: [],
  moves: 0,
  extraTubesUsed: 0,
  completed: isSolved(state),
  lastCompletion: null,
});

/** Installs a freshly generated board for `level` (ignored if the level changed meanwhile). */
export const installLevel = (save: SaveData, level: number, state: GameState): SaveData => {
  if (save.currentLevel !== level) return save;
  return { ...save, session: createSession(level, state, activePackOf(save)) };
};

/** Credits a finished run exactly once. */
export const completeLevel = (save: SaveData): ActionResult<CompletionSummary | null> => {
  const session = save.session;
  if (!session || session.completed || !isSolved(session.state)) return { save, event: null };

  const { level, moves } = session;
  const pack = activePackOf(save);
  const definition = getPackLevel(pack, level);
  // Every finished level earns at least one star; moves never end the game.
  const stars = definition ? starsForMoves(moves, definition.stars) : 1;
  const assists: AssistUsage = session.assists ?? { ...NO_ASSISTS };
  const assisted = usedAssists(assists);
  const rewardAlreadyClaimed = (save.progress.levelStars[level] || 0) >= stars;
  const claim = claimLevelReward(save.progress.levelStars, level, stars);
  const previousBest = save.progress.bestMoves[level];
  const isRecord = previousBest === undefined || moves < previousBest;
  const bestMoves = isRecord ? moves : previousBest;
  const score = calculateLeaderboardScore({ level, stars, moves });

  const levelRecords = save.levelRecords ?? {};
  const previous: LevelRecord | undefined = levelRecords[String(level)];
  const isUnassistedRecord = !assisted && (previous?.bestUnassistedMoves == null || moves < previous.bestUnassistedMoves);
  const record: LevelRecord = {
    bestStars: Math.max(previous?.bestStars ?? 0, stars),
    bestMoves: previous?.bestMoves == null ? moves : Math.min(previous.bestMoves, moves),
    bestUnassistedMoves: isUnassistedRecord ? moves : previous?.bestUnassistedMoves ?? null,
    bestUnassistedStars: assisted ? previous?.bestUnassistedStars ?? 0 : Math.max(previous?.bestUnassistedStars ?? 0, stars),
    completions: (previous?.completions ?? 0) + 1,
    ...(previous?.importedFromLegacy && !isRecord ? { importedFromLegacy: true } : {}),
  };
  const completedLevels = Math.max(save.progress.completed, level);
  const levelCount = getPackLevelCount(pack);
  const recordsAfter = { ...levelRecords, [String(level)]: record };
  const lastLevel = level === levelCount;

  const summary: CompletionSummary = {
    level,
    moves,
    stars,
    ratingLabel: STAR_LABELS[stars],
    reward: claim.reward,
    rewardAlreadyClaimed,
    isRecord,
    bestMoves,
    score,
    levelId: definition?.id,
    assists,
    assisted,
    isUnassistedRecord,
    previousBestStars: previous?.bestStars ?? 0,
    shortestMoves: definition?.solutionMoves,
    // The whole pack is complete only when every level has a record, not
    // merely when the last level is solved (old saves can unlock past gaps).
    packComplete: lastLevel && isPackFullySolved(recordsAfter, levelCount),
    lastLevel,
    ...(lastLevel ? { missingLevels: missingLevels(recordsAfter, levelCount) } : {}),
  };

  // Each level counts towards the optional daily goal once per day, however
  // often it is replayed. Level rewards are paid once per star (claimLevelReward).
  const today = createTodayKey();
  const dailyKey = `${pack}:${definition?.id ?? level}`;
  const todaysLevels = save.dailyLevels?.date === today ? save.dailyLevels.keys : [];
  const countsForDaily = !todaysLevels.includes(dailyKey);

  return {
    save: {
      ...save,
      session: { ...session, completed: true, lastCompletion: summary },
      levelRecords: recordsAfter,
      progress: {
        ...save.progress,
        completed: completedLevels,
        bestMoves: isRecord ? { ...save.progress.bestMoves, [level]: moves } : save.progress.bestMoves,
        levelStars: claim.claimed,
      },
      credits: addReward(save.credits, claim.reward),
      daily: countsForDaily ? recordDailySolve(save.daily, today) : save.daily,
      dailyLevels: countsForDaily ? { date: today, keys: [...todaysLevels, dailyKey] } : save.dailyLevels,
    },
    event: summary,
  };
};

export const applyPour = (save: SaveData, from: number, to: number): ActionResult<PourEvent> => {
  const session = save.session;
  if (!session || session.completed) return { save, event: { type: 'ignored' } };

  const result = pour(session.state, from, to);
  if (!result.valid) return { save, event: { type: 'invalid', reason: result.reason! } };

  const previous = session.history.at(-1);
  if (previous && getExactStateKey(previous) === getExactStateKey(result.state)) {
    return { save, event: { type: 'reverse-blocked' } };
  }

  const color = session.state.tubes[from].at(-1)!;
  const completedTube = getCompletedTubeCount(result.state) > getCompletedTubeCount(session.state);
  const nextSession: GameSession = {
    ...session,
    state: result.state,
    history: [...session.history, session.state].slice(-MAX_HISTORY),
    moves: session.moves + 1,
  };
  const moved = { ...save, session: nextSession };

  if (isSolved(result.state)) {
    const completion = completeLevel(moved);
    return {
      save: completion.save,
      event: { type: 'solved', from, to, color, moved: result.moved, summary: completion.event! },
    };
  }

  return { save: moved, event: { type: 'poured', from, to, color, moved: result.moved, completedTube } };
};

export type UndoEvent = 'undone' | 'nothing-to-undo' | 'no-credits' | 'ignored';

export const applyUndo = (save: SaveData): ActionResult<UndoEvent> => {
  const session = save.session;
  if (!session || session.completed) return { save, event: 'ignored' };
  const previous = session.history.at(-1);
  if (!previous) return { save, event: 'nothing-to-undo' };
  if (save.credits.undos <= 0) return { save, event: 'no-credits' };

  return {
    save: {
      ...save,
      credits: { ...save.credits, undos: save.credits.undos - 1 },
      session: {
        ...session,
        assists: { ...(session.assists ?? NO_ASSISTS), undos: (session.assists?.undos ?? 0) + 1 },
        state: previous,
        history: session.history.slice(0, -1),
        moves: Math.max(0, session.moves - 1),
      },
    },
    event: 'undone',
  };
};

export type ExtraTubeEvent = 'added' | 'no-credits' | 'limit' | 'ignored';

/**
 * Adds an empty tube to the board and to every board in the undo history, so
 * undo never takes the tube away again. It is not a move.
 */
export const applyExtraTube = (save: SaveData): ActionResult<ExtraTubeEvent> => {
  const session = save.session;
  if (!session || session.completed) return { save, event: 'ignored' };
  if (session.extraTubesUsed >= MAX_EXTRA_TUBES_PER_LEVEL) return { save, event: 'limit' };
  if (save.credits.tubes <= 0) return { save, event: 'no-credits' };

  return {
    save: {
      ...save,
      credits: { ...save.credits, tubes: save.credits.tubes - 1 },
      session: {
        ...session,
        state: addExtraTube(session.state),
        history: session.history.map(addExtraTube),
        extraTubesUsed: session.extraTubesUsed + 1,
        assists: { ...(session.assists ?? NO_ASSISTS), tubes: (session.assists?.tubes ?? 0) + 1 },
      },
    },
    event: 'added',
  };
};

export type RestartEvent = 'restarted' | 'needs-generation' | 'ignored';

/** Back to the level's start board. Extra tubes used in this run are not refunded. */
export const applyRestart = (save: SaveData): ActionResult<RestartEvent> => {
  const session = save.session;
  if (!session) return { save, event: 'ignored' };
  if (!session.initialState) return { save: { ...save, session: null }, event: 'needs-generation' };
  // The session keeps the level id of its own pack (Akış Kilidi too).
  return { save: { ...save, session: createSession(session.level, session.initialState, activePackOf(save)) }, event: 'restarted' };
};

export type OpenLevelEvent = 'opened' | 'locked' | 'missing';

/** Switches to another level; its board is installed afterwards. Completed levels can be replayed. */
export const openLevel = (save: SaveData, level: number): ActionResult<OpenLevelEvent> => {
  if (!canOpenLevel(level, save.progress.completed)) return { save, event: 'locked' };
  if (save.version >= 3 && !getPackLevel(activePackOf(save), level)) return { save, event: 'missing' };
  return { save: { ...save, currentLevel: level, session: null }, event: 'opened' };
};

/**
 * A hint (or analysis) computed for `state` may only be used while that exact
 * board is still on screen in an unfinished run. Undo, a pour, a restart onto
 * another board or a level change make an answer that arrives later stale.
 */
export const hintStillApplies = (save: SaveData, state: GameState) => Boolean(
  save.session && !save.session.completed && getExactStateKey(save.session.state) === getExactStateKey(state),
);

/** Spends one hint credit and records the help on the current run. */
export const consumeHint = (save: SaveData): SaveData => {
  if (save.credits.hints <= 0) return save;
  const session = save.session;
  return {
    ...save,
    credits: { ...save.credits, hints: save.credits.hints - 1 },
    session: session
      ? { ...session, assists: { ...(session.assists ?? NO_ASSISTS), hints: (session.assists?.hints ?? 0) + 1 } }
      : session,
  };
};

export const claimDaily = (save: SaveData): ActionResult<boolean> => {
  const snapshot = getDailySnapshot(save.daily);
  if (!snapshot.canClaim) return { save, event: false };
  return {
    save: { ...save, daily: claimDailyReward(save.daily), credits: addReward(save.credits, snapshot.reward) },
    event: true,
  };
};

const slotOf = (save: SaveData, pack: PackKind): PackSlot => ({
  packId: save.packId ?? getPackId(pack),
  currentLevel: save.currentLevel,
  session: save.session,
  completed: save.progress.completed,
  bestMoves: save.progress.bestMoves,
  levelStars: save.progress.levelStars,
  levelRecords: save.levelRecords ?? {},
});

const emptySlot = (pack: PackKind): PackSlot => ({
  packId: getPackId(pack),
  currentLevel: 1,
  session: null,
  completed: 0,
  bestMoves: {},
  levelStars: {},
  levelRecords: {},
});

/** The progress of a pack, whether it is being played or parked. */
export const packSlot = (save: SaveData, pack: PackKind): PackSlot => (
  activePackOf(save) === pack ? slotOf(save, pack) : save.parked?.[pack] ?? emptySlot(pack)
);

/**
 * Switches between the classic and the Akış Kilidi pack. The pack being left
 * is parked with its open board, so both keep their own progress.
 */
export const switchPack = (save: SaveData, target: PackKind): SaveData => {
  const current = activePackOf(save);
  if (current === target) return save;
  const incoming = save.parked?.[target] ?? emptySlot(target);
  const { [target]: _taken, ...others } = save.parked ?? {};
  return {
    ...save,
    activePack: target,
    parked: { ...others, [current]: slotOf(save, current) },
    packId: incoming.packId,
    currentLevel: incoming.currentLevel,
    session: incoming.session,
    progress: {
      ...save.progress,
      completed: incoming.completed,
      bestMoves: incoming.bestMoves,
      levelStars: incoming.levelStars,
    },
    levelRecords: incoming.levelRecords,
  };
};
