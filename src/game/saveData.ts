import { COLORS, getTutorialLevel as getTutorialBoard, isSolved, type GameState } from './waterSort';
import { deserializeDailyProgress, type DailyProgress } from './dailyProgress';
import { deserializeLevelRewards, type LevelRewardClaims } from './levelReward';
import { deserializePaletteMode, type PaletteMode } from './paletteMode';
import { parsePreferences, type Preferences } from './preferences';
import { getInitialScreenMode, type ScreenMode } from './screenMode';
import {
  DEFAULT_SENSORY_SETTINGS,
  deserializeSensorySettings,
  SENSORY_SETTINGS_STORAGE_KEY,
  type SensorySettings,
} from './sensorySettings';
import { deserializeSessionStats } from './sessionStats';
import {
  getOrCreatePlayerId,
  getOrCreatePlayerName,
  MAX_PLAYER_NAME_LENGTH,
  PLAYER_ID_STORAGE_KEY,
  PLAYER_NAME_STORAGE_KEY,
} from './playerIdentity';
import { LOCAL_LEADERBOARD_KEY, sanitizeLocalRecords, type LocalRecordEntry } from './localLeaderboard';
import type { BoosterReward } from './levelReward';
import { CLASSIC_PACK_ID, getAllClassicLevels, getClassicBoard, getClassicLevel } from './classicPack';
import { PACK_KINDS, type PackKind } from './packs';
import { starsForMoves } from './levelPack';

/*
 * Save format
 * -----------
 * Version 1 (until Faz 1): many loose localStorage keys, no undo history.
 * Version 2 (Faz 2): one JSON document under SAVE_KEY, procedural levels.
 * Version 3 (Faz 3): same document, levels come from the fixed classic pack.
 *   Progress made on procedural levels 6+ belongs to different puzzles, so it
 *   is moved to `legacy` (kept, shown, never mapped onto new levels). Levels
 *   1-5 are the same tutorial boards in every version and keep their progress.
 * Version 4 (Faz 4): tutorials 3-5 have new, simpler boards with new ids.
 *   Records of the old boards go to `tutorialArchive`; unlocked levels stay
 *   unlocked, but the new boards are not marked as completed. The Akış Kilidi
 *   pack has its own progress (`activePack` + `parked`). Weekly tasks and
 *   chests left the game; their old data is kept as it was, uninterpreted.
 *
 * Old data is never deleted: legacy keys stay untouched, a version 2 document
 * is copied to a backup key before it is upgraded, and an unreadable or
 * repaired document is backed up before anything else is written.
 */

export const SAVE_KEY = 'renk-akisi-save';
export const SAVE_BACKUP_PREFIX = 'renk-akisi-save-backup-';
export const SAVE_VERSION = 4;
export const SAVE_V2_BACKUP_KEY = 'renk-akisi-save-v2-backup';
export const SAVE_V3_BACKUP_KEY = 'renk-akisi-save-v3-backup';

/** Retired in Faz 4; old data is kept but no longer used. */
export type MilestoneClaims = Record<number, boolean>;
/** Retired in Faz 4; old data is kept but no longer used. */
export type RetiredWeekly = Record<string, unknown>;
export const MAX_HISTORY = 300;

export const LEGACY_KEYS = {
  level: 'renk-akisi-level',
  completed: 'renk-akisi-completed',
  bestMoves: 'renk-akisi-best-moves',
  state: 'renk-akisi-state',
  hintCredits: 'renk-akisi-hints',
  undoCredits: 'renk-akisi-undos',
  extraTubeCredits: 'renk-akisi-extra-tubes',
  dailyProgress: 'renk-akisi-daily-progress',
  levelRewards: 'renk-akisi-level-rewards',
  milestoneRewards: 'renk-akisi-milestone-rewards',
  weeklyProgress: 'renk-akisi-weekly-progress',
  sessionStats: 'renk-akisi-session-stats',
  paletteMode: 'renk-akisi-palette-mode',
  screenMode: 'renk-akisi-screen-mode',
  sensorySettings: SENSORY_SETTINGS_STORAGE_KEY,
  playerName: PLAYER_NAME_STORAGE_KEY,
  playerId: PLAYER_ID_STORAGE_KEY,
  localRecords: LOCAL_LEADERBOARD_KEY,
} as const;

export type Credits = BoosterReward;

export interface AssistUsage {
  hints: number;
  undos: number;
  tubes: number;
}

export const NO_ASSISTS: AssistUsage = { hints: 0, undos: 0, tubes: 0 };

export const usedAssists = (assists: AssistUsage | undefined) => Boolean(
  assists && assists.hints + assists.undos + assists.tubes > 0,
);

export interface CompletionSummary {
  level: number;
  moves: number;
  stars: number;
  ratingLabel: string;
  reward: BoosterReward;
  rewardAlreadyClaimed: boolean;
  /** Fewest moves ever for this level (with or without help). */
  isRecord: boolean;
  bestMoves: number;
  score: number;
  levelId?: string;
  assists?: AssistUsage;
  assisted?: boolean;
  /** Fewest moves for this level without hints, undo or extra tube. */
  isUnassistedRecord?: boolean;
  previousBestStars?: number;
  shortestMoves?: number;
  /** True when every level of the pack has been solved (not just the last one). */
  packComplete?: boolean;
  /** True when the solved level is the pack's last level. */
  lastLevel?: boolean;
  /** With lastLevel: pack levels that still have no record. */
  missingLevels?: number[];
}

export interface LevelRecord {
  bestStars: number;
  /** Null only for a level carried over from an old save that never stored its move count. */
  bestMoves: number | null;
  /** Null until the level is completed without any help. */
  bestUnassistedMoves: number | null;
  bestUnassistedStars: number;
  completions: number;
  /** Best result carried over from an older version; help used there is unknown. */
  importedFromLegacy?: boolean;
}

/** Progress from versions 1-2 on procedural levels, kept apart from the classic pack. */
export interface LegacyArchive {
  fromVersion: number;
  currentLevel: number;
  completed: number;
  bestMoves: Record<string, number>;
  levelStars: LevelRewardClaims;
  /** The board the player had open, if any. Not playable in the classic pack. */
  session: GameSession | null;
  records: LocalRecordEntry[];
}

export interface GameSession {
  level: number;
  /** Board at the start of the level; null for migrated saves (regenerated on restart). */
  initialState: GameState | null;
  state: GameState;
  /** Boards before each pour, oldest first. Undo pops from the end. */
  history: GameState[];
  moves: number;
  extraTubesUsed: number;
  /** True once this run's completion has been credited. Prevents double rewards. */
  completed: boolean;
  lastCompletion: CompletionSummary | null;
  /** Classic pack level id (version 3). */
  levelId?: string;
  /** Help used during this run (version 3). */
  assists?: AssistUsage;
}

/** Progress of the pack that is not being played right now. */
export interface PackSlot {
  packId: string;
  currentLevel: number;
  session: GameSession | null;
  completed: number;
  bestMoves: Record<string, number>;
  levelStars: LevelRewardClaims;
  levelRecords: Record<string, LevelRecord>;
}

/** Version 3 records of tutorial boards that were replaced in version 4. */
export interface TutorialArchive {
  fromPack: string;
  levelRecords: Record<string, LevelRecord>;
  bestMoves: Record<string, number>;
  levelStars: LevelRewardClaims;
  session: GameSession | null;
}

/** Levels that already counted towards today's daily goal ("pack:levelId"). */
export interface DailyLevels {
  date: string;
  keys: string[];
}

export interface SaveData {
  /** 4 for current saves; 2 only for intermediate results of migrating version 1. */
  version: number;
  packId?: string;
  currentLevel: number;
  /** Null while the current level still has to be generated. */
  session: GameSession | null;
  progress: {
    completed: number;
    bestMoves: Record<string, number>;
    levelStars: LevelRewardClaims;
    milestoneClaims: MilestoneClaims;
  };
  credits: Credits;
  daily: DailyProgress | null;
  /** Retired weekly task data, kept as it was. */
  weekly: RetiredWeekly | null;
  settings: {
    palette: PaletteMode;
    screen: ScreenMode;
    sensory: SensorySettings;
    /** Music, colour-blind symbols and reduced motion (Faz 5); missing means defaults. */
    prefs?: Preferences;
  };
  player: { id: string; name: string };
  records: LocalRecordEntry[];
  /** Per classic level, keyed by level number (version 3). */
  levelRecords?: Record<string, LevelRecord>;
  legacy?: LegacyArchive | null;
  /** Pack whose progress sits in the top-level fields (version 4). */
  activePack?: PackKind;
  /** Progress of the other pack while it is not played (version 4). */
  parked?: Partial<Record<PackKind, PackSlot>>;
  dailyLevels?: DailyLevels | null;
  tutorialArchive?: TutorialArchive | null;
}

export type LoadNotice =
  | { kind: 'new' }
  | { kind: 'loaded' }
  | { kind: 'migrated' }
  | { kind: 'upgraded'; backupKey: string }
  | { kind: 'repaired'; backupKey: string | null; problems: string[] }
  | { kind: 'unreadable'; backupKey: string | null }
  /** Written by a newer version of the game; left untouched. */
  | { kind: 'unsupported'; version: number };

export interface LoadResult {
  save: SaveData;
  notice: LoadNotice;
  /**
   * True when writing would overwrite progress that could not be backed up
   * (storage full) or that this version cannot read (a newer save). The game
   * then plays without saving and tells the player why.
   */
  readOnly?: boolean;
}

type SaveStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const DEFAULT_CREDITS: Credits = { hints: 3, undos: 2, tubes: 1 };

const COLOR_SET = new Set<string>(COLORS);

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
);

const nonNegativeInt = (value: unknown, fallback: number) => (
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : fallback
);

const positiveInt = (value: unknown, fallback: number) => (
  typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : fallback
);

export const parseGameState = (value: unknown): GameState | null => {
  if (!isRecord(value)) return null;
  const { capacity, tubes } = value;
  if (typeof capacity !== 'number' || !Number.isInteger(capacity) || capacity < 1 || capacity > 8) return null;
  if (!Array.isArray(tubes) || tubes.length < 1 || tubes.length > 24) return null;
  const parsed: string[][] = [];
  for (const tube of tubes) {
    if (!Array.isArray(tube) || tube.length > capacity) return null;
    if (!tube.every(color => typeof color === 'string' && COLOR_SET.has(color))) return null;
    parsed.push([...tube] as string[]);
  }
  if (value.locks === undefined) return { capacity, tubes: parsed };
  const { locks } = value;
  if (!Array.isArray(locks) || locks.length !== parsed.length) return null;
  if (!locks.every(lock => lock === null || (typeof lock === 'string' && COLOR_SET.has(lock)))) return null;
  return { capacity, tubes: parsed, locks: [...locks] as (string | null)[] };
};

const parseBestMoves = (value: unknown): Record<string, number> => {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(([level, moves]) => (
      Number.isInteger(Number(level)) && Number(level) > 0
      && typeof moves === 'number' && Number.isInteger(moves) && moves > 0
    )),
  ) as Record<string, number>;
};

const parseCredits = (value: unknown, fallback: Credits): Credits => {
  if (!isRecord(value)) return { ...fallback };
  return {
    hints: nonNegativeInt(value.hints, fallback.hints),
    undos: nonNegativeInt(value.undos, fallback.undos),
    tubes: nonNegativeInt(value.tubes, fallback.tubes),
  };
};

const parseCompletion = (value: unknown): CompletionSummary | null => {
  if (!isRecord(value)) return null;
  const reward = isRecord(value.reward) ? parseCredits(value.reward, { hints: 0, undos: 0, tubes: 0 }) : null;
  if (
    !reward
    || typeof value.ratingLabel !== 'string'
    || typeof value.isRecord !== 'boolean'
    || typeof value.rewardAlreadyClaimed !== 'boolean'
  ) return null;
  return {
    level: positiveInt(value.level, 1),
    moves: nonNegativeInt(value.moves, 0),
    stars: Math.min(3, nonNegativeInt(value.stars, 1)),
    ratingLabel: value.ratingLabel,
    reward,
    rewardAlreadyClaimed: value.rewardAlreadyClaimed,
    isRecord: value.isRecord,
    bestMoves: nonNegativeInt(value.bestMoves, 0),
    score: nonNegativeInt(value.score, 0),
    ...(typeof value.levelId === 'string' ? { levelId: value.levelId } : {}),
    ...(isRecord(value.assists) ? { assists: parseCredits(value.assists, NO_ASSISTS) } : {}),
    ...(typeof value.assisted === 'boolean' ? { assisted: value.assisted } : {}),
    ...(typeof value.isUnassistedRecord === 'boolean' ? { isUnassistedRecord: value.isUnassistedRecord } : {}),
    ...(typeof value.previousBestStars === 'number' ? { previousBestStars: Math.min(3, nonNegativeInt(value.previousBestStars, 0)) } : {}),
    ...(typeof value.shortestMoves === 'number' ? { shortestMoves: nonNegativeInt(value.shortestMoves, 0) } : {}),
    ...(typeof value.packComplete === 'boolean' ? { packComplete: value.packComplete } : {}),
    ...(typeof value.lastLevel === 'boolean' ? { lastLevel: value.lastLevel } : {}),
    ...(Array.isArray(value.missingLevels)
      ? { missingLevels: value.missingLevels.filter((level): level is number => Number.isInteger(level) && level > 0).slice(0, 200) }
      : {}),
  };
};

const parseSession = (value: unknown, problems: string[]): GameSession | null => {
  if (value === null) return null;
  if (!isRecord(value)) {
    problems.push('session');
    return null;
  }
  const state = parseGameState(value.state);
  if (!state) {
    problems.push('session.state');
    return null;
  }
  const history: GameState[] = [];
  if (Array.isArray(value.history)) {
    for (const entry of value.history.slice(-MAX_HISTORY)) {
      const parsed = parseGameState(entry);
      if (!parsed) {
        // Drop the unreadable prefix: undo can never jump over a broken entry.
        problems.push('session.history');
        history.length = 0;
        continue;
      }
      history.push(parsed);
    }
  } else if (value.history !== undefined) {
    problems.push('session.history');
  }
  const initialState = value.initialState === null ? null : parseGameState(value.initialState);
  if (value.initialState !== null && !initialState) problems.push('session.initialState');
  const solved = isSolved(state);
  const completedFlag = typeof value.completed === 'boolean' ? value.completed : solved;
  return {
    level: positiveInt(value.level, 1),
    initialState,
    state,
    history,
    moves: nonNegativeInt(value.moves, history.length),
    extraTubesUsed: nonNegativeInt(value.extraTubesUsed, 0),
    // A solved board is always treated as credited, so a damaged flag can
    // never hand out the completion reward twice.
    completed: completedFlag || solved,
    lastCompletion: parseCompletion(value.lastCompletion),
    ...(typeof value.levelId === 'string' ? { levelId: value.levelId } : {}),
    ...(value.assists !== undefined ? { assists: parseCredits(value.assists, NO_ASSISTS) } : {}),
  };
};

const parseLevelRecords = (value: unknown, problems: string[]): Record<string, LevelRecord> => {
  if (value === undefined) return {};
  if (!isRecord(value)) {
    problems.push('levelRecords');
    return {};
  }
  const records: Record<string, LevelRecord> = {};
  for (const [level, entry] of Object.entries(value)) {
    const number = Number(level);
    if (!Number.isInteger(number) || number < 1 || !isRecord(entry)) {
      problems.push(`levelRecords.${level}`);
      continue;
    }
    const imported = entry.importedFromLegacy === true;
    const bestMoves = entry.bestMoves === null && imported ? null : positiveInt(entry.bestMoves, 0);
    if (bestMoves === 0) {
      problems.push(`levelRecords.${level}`);
      continue;
    }
    records[String(number)] = {
      bestStars: Math.min(3, Math.max(1, nonNegativeInt(entry.bestStars, 1))),
      bestMoves,
      bestUnassistedMoves: typeof entry.bestUnassistedMoves === 'number' && entry.bestUnassistedMoves > 0
        ? Math.floor(entry.bestUnassistedMoves)
        : null,
      bestUnassistedStars: Math.min(3, nonNegativeInt(entry.bestUnassistedStars, 0)),
      completions: Math.max(1, nonNegativeInt(entry.completions, 1)),
      ...(imported ? { importedFromLegacy: true } : {}),
    };
  }
  return records;
};

const parseMilestoneClaims = (value: unknown): MilestoneClaims => {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter(([level, claimed]) => Number.isInteger(Number(level)) && Number(level) > 0 && claimed === true)
      .map(([level]) => [Number(level), true]),
  );
};

const parsePackKind = (value: unknown): PackKind => (
  PACK_KINDS.includes(value as PackKind) ? value as PackKind : 'classic'
);

const parsePackSlot = (value: unknown, problems: string[], name: string): PackSlot | undefined => {
  if (value === undefined || value === null) return undefined;
  if (!isRecord(value) || typeof value.packId !== 'string') {
    problems.push(`parked.${name}`);
    return undefined;
  }
  const session = parseSession(value.session ?? null, problems);
  const currentLevel = positiveInt(value.currentLevel, 1);
  return {
    packId: value.packId,
    currentLevel,
    session: session && session.level === currentLevel ? session : null,
    completed: nonNegativeInt(value.completed, 0),
    bestMoves: parseBestMoves(value.bestMoves),
    levelStars: deserializeLevelRewards(JSON.stringify(value.levelStars ?? {})),
    levelRecords: parseLevelRecords(value.levelRecords, problems),
  };
};

const parseParked = (value: unknown, problems: string[]): Partial<Record<PackKind, PackSlot>> => {
  if (value === undefined) return {};
  if (!isRecord(value)) {
    problems.push('parked');
    return {};
  }
  const parked: Partial<Record<PackKind, PackSlot>> = {};
  for (const kind of PACK_KINDS) {
    const slot = parsePackSlot(value[kind], problems, kind);
    if (slot) parked[kind] = slot;
  }
  return parked;
};

const parseTutorialArchive = (value: unknown, problems: string[]): TutorialArchive | null => {
  if (value === null || value === undefined) return null;
  if (!isRecord(value) || typeof value.fromPack !== 'string') {
    problems.push('tutorialArchive');
    return null;
  }
  return {
    fromPack: value.fromPack,
    levelRecords: parseLevelRecords(value.levelRecords, problems),
    bestMoves: parseBestMoves(value.bestMoves),
    levelStars: deserializeLevelRewards(JSON.stringify(value.levelStars ?? {})),
    session: parseSession(value.session ?? null, problems),
  };
};

const parseDailyLevels = (value: unknown): DailyLevels | null => {
  if (!isRecord(value) || typeof value.date !== 'string' || !Array.isArray(value.keys)) return null;
  return { date: value.date, keys: value.keys.filter((key): key is string => typeof key === 'string').slice(0, 500) };
};

const parseRetiredWeekly = (value: unknown): RetiredWeekly | null => (isRecord(value) ? { ...value } : null);

const parseLegacyArchive = (value: unknown, problems: string[]): LegacyArchive | null => {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) {
    problems.push('legacy');
    return null;
  }
  return {
    fromVersion: positiveInt(value.fromVersion, 2),
    currentLevel: positiveInt(value.currentLevel, 1),
    completed: nonNegativeInt(value.completed, 0),
    bestMoves: parseBestMoves(value.bestMoves),
    levelStars: deserializeLevelRewards(JSON.stringify(value.levelStars ?? {})),
    session: parseSession(value.session ?? null, problems),
    records: sanitizeLocalRecords(value.records),
  };
};

const createPlayer = () => {
  const memory = new Map<string, string>();
  const temp = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, v: string) => { memory.set(key, v); } };
  return { id: getOrCreatePlayerId(temp), name: getOrCreatePlayerName(temp) };
};

const parsePlayer = (value: unknown): { id: string; name: string } => {
  const fresh = createPlayer();
  if (!isRecord(value)) return fresh;
  const id = typeof value.id === 'string' && /^player_[a-z0-9]{10}$/.test(value.id) ? value.id : fresh.id;
  const name = typeof value.name === 'string' && value.name.trim()
    ? value.name.trim().slice(0, MAX_PLAYER_NAME_LENGTH)
    : fresh.name;
  return { id, name };
};

export const createDefaultSave = (): SaveData => ({
  version: SAVE_VERSION,
  packId: CLASSIC_PACK_ID,
  currentLevel: 1,
  session: null,
  progress: { completed: 0, bestMoves: {}, levelStars: {}, milestoneClaims: {} },
  credits: { ...DEFAULT_CREDITS },
  daily: null,
  weekly: null,
  settings: { palette: 'vivid', screen: 'menu', sensory: { ...DEFAULT_SENSORY_SETTINGS } },
  player: createPlayer(),
  records: [],
  levelRecords: {},
  legacy: null,
  activePack: 'classic',
  parked: {},
  dailyLevels: null,
  tutorialArchive: null,
});

/** Parses a version 2, 3 or 4 document. Returns the problems it had to repair. */
export const parseSaveDocument = (raw: string): { save: SaveData; problems: string[] } | null => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || ![2, 3, SAVE_VERSION].includes(parsed.version as number)) return null;
  const version = parsed.version as number;

  const problems: string[] = [];
  const defaults = createDefaultSave();
  const progress = isRecord(parsed.progress) ? parsed.progress : (problems.push('progress'), {} as Record<string, unknown>);
  const settings = isRecord(parsed.settings) ? parsed.settings : (problems.push('settings'), {} as Record<string, unknown>);
  const session = parseSession(parsed.session ?? null, problems);
  const currentLevel = positiveInt(parsed.currentLevel, session?.level ?? 1);
  if (parsed.currentLevel !== currentLevel) problems.push('currentLevel');

  const save: SaveData = {
    version,
    ...(version >= 3 ? { packId: typeof parsed.packId === 'string' ? parsed.packId : CLASSIC_PACK_ID } : {}),
    currentLevel,
    // A session for a different level than the current one is stale.
    session: session && session.level === currentLevel ? session : null,
    progress: {
      completed: nonNegativeInt(progress.completed, 0),
      bestMoves: parseBestMoves(progress.bestMoves),
      levelStars: deserializeLevelRewards(JSON.stringify(progress.levelStars ?? {})),
      milestoneClaims: parseMilestoneClaims(progress.milestoneClaims),
    },
    credits: parseCredits(parsed.credits, DEFAULT_CREDITS),
    daily: deserializeDailyProgress(JSON.stringify(parsed.daily ?? null)),
    weekly: parseRetiredWeekly(parsed.weekly),
    settings: {
      palette: deserializePaletteMode(typeof settings.palette === 'string' ? settings.palette : null),
      screen: getInitialScreenMode(typeof settings.screen === 'string' ? settings.screen : null),
      sensory: deserializeSensorySettings(JSON.stringify(settings.sensory ?? defaults.settings.sensory)),
      ...(settings.prefs !== undefined ? { prefs: parsePreferences(settings.prefs) } : {}),
    },
    player: parsePlayer(parsed.player),
    records: sanitizeLocalRecords(parsed.records),
    ...(version >= 3
      ? {
        levelRecords: parseLevelRecords(parsed.levelRecords, problems),
        legacy: parseLegacyArchive(parsed.legacy, problems),
      }
      : {}),
    ...(version >= 4
      ? {
        activePack: parsePackKind(parsed.activePack),
        parked: parseParked(parsed.parked, problems),
        dailyLevels: parseDailyLevels(parsed.dailyLevels),
        tutorialArchive: parseTutorialArchive(parsed.tutorialArchive, problems),
      }
      : {}),
  };
  if (session && session.level !== currentLevel) problems.push('session.level');
  if (!isRecord(parsed.player)) problems.push('player');
  return { save, problems };
};

const readLegacyNumber = (storage: SaveStorage, key: string, fallback: number, min: number) => {
  const raw = storage.getItem(key);
  if (raw === null) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= min ? Math.floor(value) : fallback;
};

const readLegacyJson = (storage: SaveStorage, key: string): unknown => {
  try {
    return JSON.parse(storage.getItem(key) || 'null');
  } catch {
    return null;
  }
};

export const hasLegacyData = (storage: SaveStorage) => (
  Object.values(LEGACY_KEYS).some(key => storage.getItem(key) !== null)
);

/**
 * Builds a version 2 save from the loose version 1 keys. Reads only.
 * This is the first step of the migration chain; loadSave then upgrades it to
 * version 3 with upgradeToClassicPack().
 */
export const migrateLegacySave = (storage: SaveStorage): SaveData => {
  const {
    packId: _packId,
    levelRecords: _records,
    legacy: _legacy,
    activePack: _activePack,
    parked: _parked,
    dailyLevels: _dailyLevels,
    tutorialArchive: _tutorialArchive,
    ...base
  } = createDefaultSave();
  const save: SaveData = { ...base, version: 2 };
  const level = readLegacyNumber(storage, LEGACY_KEYS.level, 1, 1);
  const state = parseGameState(readLegacyJson(storage, LEGACY_KEYS.state));
  const moves = deserializeSessionStats(storage.getItem(LEGACY_KEYS.sessionStats)).moves;
  const legacyName = storage.getItem(LEGACY_KEYS.playerName);
  const legacyId = storage.getItem(LEGACY_KEYS.playerId);

  save.currentLevel = level;
  // Version 1 had no undo history and no record of the level's start board.
  save.session = state
    ? {
      level,
      initialState: null,
      state,
      history: [],
      moves,
      extraTubesUsed: 0,
      completed: isSolved(state),
      lastCompletion: null,
    }
    : null;
  save.progress = {
    completed: readLegacyNumber(storage, LEGACY_KEYS.completed, 0, 0),
    bestMoves: parseBestMoves(readLegacyJson(storage, LEGACY_KEYS.bestMoves)),
    levelStars: deserializeLevelRewards(storage.getItem(LEGACY_KEYS.levelRewards)),
    milestoneClaims: parseMilestoneClaims(readLegacyJson(storage, LEGACY_KEYS.milestoneRewards)),
  };
  save.credits = {
    hints: readLegacyNumber(storage, LEGACY_KEYS.hintCredits, DEFAULT_CREDITS.hints, 0),
    undos: readLegacyNumber(storage, LEGACY_KEYS.undoCredits, DEFAULT_CREDITS.undos, 0),
    tubes: readLegacyNumber(storage, LEGACY_KEYS.extraTubeCredits, DEFAULT_CREDITS.tubes, 0),
  };
  save.daily = deserializeDailyProgress(storage.getItem(LEGACY_KEYS.dailyProgress));
  save.weekly = parseRetiredWeekly(readLegacyJson(storage, LEGACY_KEYS.weeklyProgress));
  save.settings = {
    palette: deserializePaletteMode(storage.getItem(LEGACY_KEYS.paletteMode)),
    screen: getInitialScreenMode(storage.getItem(LEGACY_KEYS.screenMode)),
    sensory: deserializeSensorySettings(storage.getItem(LEGACY_KEYS.sensorySettings)),
  };
  save.player = parsePlayer({ id: legacyId, name: legacyName });
  save.records = sanitizeLocalRecords(readLegacyJson(storage, LEGACY_KEYS.localRecords));
  return save;
};

/** Tutorial levels of the procedural versions 1-2. */
const TUTORIAL_LEVELS = 5;

const sameBoard = (a: GameState | null, b: GameState | null) => (
  Boolean(a && b) && JSON.stringify(a) === JSON.stringify(b)
);

const VERSION_4_FIELDS = {
  activePack: 'classic' as PackKind,
  parked: {},
  dailyLevels: null,
  tutorialArchive: null,
};

/**
 * Version 2 -> current. Procedural progress beyond the tutorials belongs to
 * other puzzles than the classic pack, so it is archived in `legacy` and never
 * mapped onto classic levels. Records carry over only for tutorial levels
 * whose boards are identical (checked, not assumed: since Faz 4 that is 1-2).
 * Levels that were unlocked (up to tutorial 5) stay unlocked.
 */
export const upgradeToClassicPack = (old: SaveData): SaveData => {
  if (old.version >= 3) return old;

  const carried: number[] = [];
  for (let level = 1; level <= Math.min(TUTORIAL_LEVELS, old.progress.completed); level += 1) {
    if (!sameBoard(getTutorialBoard(level), getClassicBoard(level))) break;
    carried.push(level);
  }

  const levelRecords: Record<string, LevelRecord> = {};
  const bestMoves: Record<string, number> = {};
  const levelStars: LevelRewardClaims = {};
  for (const level of carried) {
    const definition = getClassicLevel(level);
    const best = old.progress.bestMoves[level];
    const oldStars = old.progress.levelStars[level];
    if (oldStars !== undefined) levelStars[level] = oldStars;
    if (!definition) continue;
    if (best) bestMoves[level] = best;
    // A completed tutorial stays completed even when the old save never stored its moves.
    levelRecords[String(level)] = {
      bestStars: best ? starsForMoves(best, definition.stars) : Math.min(3, Math.max(1, oldStars ?? 1)),
      bestMoves: best ?? null,
      bestUnassistedMoves: null,
      bestUnassistedStars: 0,
      completions: 1,
      importedFromLegacy: true,
    };
  }

  // Unlocks are kept; completion (records, stars) only for identical boards.
  const completed = Math.min(TUTORIAL_LEVELS, old.progress.completed);
  // The open board can be kept only when it is the same board as in the pack.
  const keepSession = Boolean(
    old.session
    && old.session.level <= TUTORIAL_LEVELS
    && old.session.level === old.currentLevel
    && old.currentLevel <= completed + 1
    && (old.session.initialState === null || sameBoard(old.session.initialState, getClassicBoard(old.session.level))),
  );
  const currentLevel = keepSession ? old.currentLevel : Math.min(completed + 1, 100);
  const hasLegacyProgress = old.progress.completed > 0 || old.session !== null || old.records.length > 0;

  return {
    ...old,
    version: SAVE_VERSION,
    packId: CLASSIC_PACK_ID,
    currentLevel,
    session: keepSession && old.session
      ? { ...old.session, levelId: getClassicLevel(old.session.level)?.id, assists: { ...NO_ASSISTS } }
      : null,
    progress: {
      completed,
      bestMoves,
      levelStars,
      // Milestone chests were paid for completed levels; never pay them twice.
      milestoneClaims: old.progress.milestoneClaims,
    },
    levelRecords,
    ...VERSION_4_FIELDS,
    legacy: hasLegacyProgress
      ? {
        fromVersion: old.version,
        currentLevel: old.currentLevel,
        completed: old.progress.completed,
        bestMoves: old.progress.bestMoves,
        levelStars: old.progress.levelStars,
        session: keepSession ? null : old.session,
        records: old.records,
      }
      : null,
  };
};

/**
 * Version 3 -> 4. Tutorials 3-5 got new boards (new ids). Everything that
 * belongs to the old boards (records, best moves, reward claims, an open
 * board) moves to `tutorialArchive`. Unlocks (`progress.completed`) and the
 * records of unchanged levels stay as they are.
 */
export const upgradeToV4 = (old: SaveData): SaveData => {
  if (old.version >= SAVE_VERSION) return old;
  if (old.version < 3) return upgradeToClassicPack(old);
  const next: SaveData = { ...old, ...VERSION_4_FIELDS, version: SAVE_VERSION, packId: CLASSIC_PACK_ID };
  if (old.packId === CLASSIC_PACK_ID) return next;

  const replaced = getAllClassicLevels().filter(level => level.replaces);
  const levelRecords = { ...(old.levelRecords ?? {}) };
  const bestMoves = { ...old.progress.bestMoves };
  const levelStars = { ...old.progress.levelStars };
  const archive: TutorialArchive = {
    fromPack: old.packId ?? 'classic-v1',
    levelRecords: {},
    bestMoves: {},
    levelStars: {},
    session: null,
  };
  for (const { number } of replaced) {
    const key = String(number);
    if (levelRecords[key]) archive.levelRecords[key] = levelRecords[key];
    if (bestMoves[key] !== undefined) archive.bestMoves[key] = bestMoves[key];
    if (levelStars[number] !== undefined) archive.levelStars[number] = levelStars[number];
    delete levelRecords[key];
    delete bestMoves[key];
    delete levelStars[number];
  }
  const session = old.session;
  const sessionReplaced = Boolean(session && replaced.some(level => (
    level.number === session.level && session.levelId !== level.id
  )));
  if (sessionReplaced) archive.session = session;
  const hasArchive = Object.keys(archive.levelRecords).length > 0
    || Object.keys(archive.bestMoves).length > 0
    || Object.keys(archive.levelStars).length > 0
    || archive.session !== null;

  return {
    ...next,
    session: sessionReplaced ? null : old.session,
    progress: { ...old.progress, bestMoves, levelStars },
    levelRecords,
    tutorialArchive: hasArchive ? archive : null,
  };
};

/**
 * Copies `raw` to `key`, never over a different existing copy: an existing
 * backup with other content stays, and the new copy gets a numbered key.
 * Returns the key used, or null when the copy could not be written.
 */
export const writeBackupOnce = (storage: SaveStorage, key: string, raw: string): string | null => {
  try {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const candidate = attempt === 0 ? key : `${key}-${attempt + 1}`;
      const existing = storage.getItem(candidate);
      if (existing === raw) return candidate;
      if (existing !== null) continue;
      storage.setItem(candidate, raw);
      return storage.getItem(candidate) === raw ? candidate : null;
    }
    return null;
  } catch {
    // Storage full (QuotaExceededError) or unavailable.
    return null;
  }
};

const backupRaw = (storage: SaveStorage, raw: string, now: Date) => (
  writeBackupOnce(storage, `${SAVE_BACKUP_PREFIX}${now.toISOString()}`, raw)
);

/** The version number of a document this build cannot read because it is newer. */
export const futureSaveVersion = (raw: string): number | null => {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || typeof parsed.version !== 'number' || !Number.isInteger(parsed.version)) return null;
    return parsed.version > SAVE_VERSION ? parsed.version : null;
  } catch {
    return null;
  }
};

/**
 * Loads the save. Never deletes anything: an unreadable or repaired document
 * is copied to a backup key first, and legacy keys stay where they are.
 */
export const loadSave = (storage: SaveStorage, now = new Date()): LoadResult => {
  const raw = storage.getItem(SAVE_KEY);
  if (raw !== null) {
    // A newer game version wrote this save: keep it exactly as it is and do
    // not write over it (playing on would reset that progress).
    const newer = futureSaveVersion(raw);
    if (newer !== null) {
      return { save: createDefaultSave(), notice: { kind: 'unsupported', version: newer }, readOnly: true };
    }
    const parsed = parseSaveDocument(raw);
    if (parsed && parsed.problems.length === 0) {
      if (parsed.save.version === SAVE_VERSION) return { save: parsed.save, notice: { kind: 'loaded' } };
      // A healthy older document: keep an untouched copy, then upgrade.
      // An earlier migration backup is never overwritten (writeBackupOnce).
      const backupKey = writeBackupOnce(storage, parsed.save.version === 2 ? SAVE_V2_BACKUP_KEY : SAVE_V3_BACKUP_KEY, raw);
      if (backupKey === null) {
        // Without room for the copy, keep the older document as it is.
        return { save: parsed.save, notice: { kind: 'loaded' } };
      }
      return { save: upgradeToV4(parsed.save), notice: { kind: 'upgraded', backupKey } };
    }
    const backupKey = backupRaw(storage, raw, now);
    // Without a backup, the next write would replace the only copy: play without saving.
    const readOnly = backupKey === null;
    if (parsed) return { save: upgradeToV4(parsed.save), notice: { kind: 'repaired', backupKey, problems: parsed.problems }, readOnly };
    const fallback = hasLegacyData(storage) ? upgradeToClassicPack(migrateLegacySave(storage)) : createDefaultSave();
    return { save: fallback, notice: { kind: 'unreadable', backupKey }, readOnly };
  }
  if (hasLegacyData(storage)) return { save: upgradeToClassicPack(migrateLegacySave(storage)), notice: { kind: 'migrated' } };
  return { save: createDefaultSave(), notice: { kind: 'new' } };
};

export const serializeSave = (save: SaveData) => JSON.stringify(save);

export const persistSave = (storage: SaveStorage, save: SaveData): boolean => {
  try {
    storage.setItem(SAVE_KEY, serializeSave(save));
    return true;
  } catch {
    return false;
  }
};
