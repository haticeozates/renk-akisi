export interface DailyProgress {
  lastClaimDate: string | null;
  solvedDate: string | null;
  solvedToday: number;
  streak: number;
  totalClaims: number;
}

export interface DailyReward {
  hints: number;
  undos: number;
  tubes: number;
}

export interface DailySnapshot {
  streak: number;
  target: number;
  solvedToday: number;
  canClaim: boolean;
  reward: DailyReward;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DAILY_TARGET = 3;

const parseDate = (date: string) => {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

const daysBetween = (from: string, to: string) => (
  Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / DAY_MS)
);

export const createTodayKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/** Milliseconds until the next local midnight (at least 1 s, so a timer never spins). */
export const msUntilNextDay = (now = new Date()) => {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(1000, next.getTime() - now.getTime());
};

export const DAILY_REWARD: DailyReward = {
  hints: 1,
  undos: 1,
  tubes: 1,
};

export const getDailySnapshot = (
  progress: DailyProgress | null,
  today = createTodayKey(),
): DailySnapshot => {
  const solvedToday = progress?.solvedDate === today ? progress.solvedToday : 0;
  const canClaim = solvedToday >= DAILY_TARGET && progress?.lastClaimDate !== today;
  return {
    streak: progress?.streak ?? 0,
    target: DAILY_TARGET,
    solvedToday,
    canClaim,
    reward: DAILY_REWARD,
  };
};

export const recordDailySolve = (
  progress: DailyProgress | null,
  today = createTodayKey(),
): DailyProgress => {
  const solvedToday = progress?.solvedDate === today ? progress.solvedToday + 1 : 1;

  return {
    lastClaimDate: progress?.lastClaimDate ?? null,
    solvedDate: today,
    solvedToday,
    streak: progress?.streak ?? 0,
    totalClaims: progress?.totalClaims ?? 0,
  };
};

export const claimDailyReward = (
  progress: DailyProgress | null,
  today = createTodayKey(),
): DailyProgress => {
  if (progress?.lastClaimDate === today) return progress;
  if (!getDailySnapshot(progress, today).canClaim) {
    return progress ?? {
      lastClaimDate: null,
      solvedDate: null,
      solvedToday: 0,
      streak: 0,
      totalClaims: 0,
    };
  }

  const streak = progress?.lastClaimDate && daysBetween(progress.lastClaimDate, today) === 1
    ? progress.streak + 1
    : 1;

  return {
    lastClaimDate: today,
    solvedDate: progress?.solvedDate ?? null,
    solvedToday: progress?.solvedToday ?? 0,
    streak,
    totalClaims: (progress?.totalClaims ?? 0) + 1,
  };
};

export const deserializeDailyProgress = (value: string | null): DailyProgress | null => {
  if (!value) return null;

  try {
    const parsed = JSON.parse(value);
    if (
      typeof parsed !== 'object'
      || typeof parsed.streak !== 'number'
      || typeof parsed.totalClaims !== 'number'
      || (typeof parsed.lastClaimDate !== 'string' && parsed.lastClaimDate !== null)
    ) {
      return null;
    }

    return {
      lastClaimDate: parsed.lastClaimDate,
      solvedDate: typeof parsed.solvedDate === 'string' ? parsed.solvedDate : null,
      solvedToday: typeof parsed.solvedToday === 'number' ? parsed.solvedToday : 0,
      streak: parsed.streak,
      totalClaims: parsed.totalClaims,
    };
  } catch {
    return null;
  }
};

