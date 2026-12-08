/*
 * Builds src/levels/flowLockPack.json and docs/AKIS-KILIDI-RAPORU.md.
 * Akış Kilidi: some tubes start locked; a lock opens when a tube of its key
 * colour is completed. Deterministic, run offline:
 *   npm run levels:flow
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COLORS, isSolved, pour, type GameState, type Move } from '../src/game/waterSort';
import { solve, solveOptimal } from '../src/game/solver';
import { arePuzzlesEquivalent, boardFingerprint, measureLevel, puzzleSignature, type LevelMetrics } from '../src/game/levelMetrics';
import { starThresholdsFor, type LevelTier, type StoredLevel, type StoredPack } from '../src/game/levelPack';

const ROOT = process.argv[2] || process.cwd();
const PACK_ID = 'flow-lock-v1';
const LEVEL_COUNT = 10;
const NODE_BUDGET = 400_000;
const TIME_BUDGET_MS = 20_000;

interface Candidate {
  board: GameState;
  solution: Array<[number, number]>;
  shortest: boolean;
  metrics: LevelMetrics;
  withoutLocks: number;
  source: string;
}

const seeded = (seed: number) => {
  let value = seed >>> 0 || 1;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
};

/**
 * A shuffled board plus locks. `lockedFilled` filled tubes get a key colour
 * they do not contain; `lockedEmpty` extra empty tubes are locked too (space
 * that opens later).
 */
const randomBoard = (colors: number, empties: number, lockedFilled: number, lockedEmpty: number, seed: number): GameState => {
  const random = seeded(seed);
  const palette = COLORS.slice(0, colors);
  const pool = palette.flatMap(color => [color, color, color, color]);
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap], pool[index]];
  }
  const tubes: string[][] = [
    ...Array.from({ length: colors }, (_, tube) => pool.slice(tube * 4, tube * 4 + 4)),
    ...Array.from({ length: empties + lockedEmpty }, () => [] as string[]),
  ];
  const locks: (string | null)[] = tubes.map(() => null);
  const filledOrder = Array.from({ length: colors }, (_, index) => index).sort(() => random() - 0.5);
  let placed = 0;
  for (const index of filledOrder) {
    if (placed >= lockedFilled) break;
    const keys = palette.filter(color => !tubes[index].includes(color));
    if (keys.length === 0) continue;
    locks[index] = keys[Math.floor(random() * keys.length)];
    placed += 1;
  }
  for (let index = 0; index < lockedEmpty; index += 1) {
    locks[colors + empties + index] = palette[Math.floor(random() * palette.length)];
  }
  return { capacity: 4, tubes, locks };
};

const replay = (board: GameState, solution: Array<[number, number]>) => {
  let state = board;
  for (const [from, to] of solution) {
    const result = pour(state, from, to);
    if (!result.valid) return false;
    state = result.state;
  }
  return isSolved(state);
};

const stats = { tried: 0, unsolvable: 0, limit: 0, notShortest: 0, lockIrrelevant: 0, duplicate: 0, trivial: 0 };

const toPairs = (moves: Move[]) => moves.map(move => [move.from, move.to] as [number, number]);

const evaluate = (board: GameState, source: string): Candidate | null => {
  stats.tried += 1;
  if (isSolved(board)) {
    stats.trivial += 1;
    return null;
  }
  const optimal = solveOptimal(board, { maxNodes: NODE_BUDGET, timeLimitMs: TIME_BUDGET_MS });
  let moves: Move[];
  let shortest: boolean;
  let explored: number;
  if (optimal.status === 'unsolvable') {
    stats.unsolvable += 1;
    return null;
  }
  if (optimal.status === 'optimal') {
    moves = optimal.moves;
    shortest = true;
    explored = optimal.explored;
  } else {
    // Not proven shortest: keep only a verified solution, never call it shortest.
    const any = solve(board, { maxNodes: NODE_BUDGET, timeLimitMs: TIME_BUDGET_MS });
    if (any.status !== 'solved') {
      stats.limit += 1;
      return null;
    }
    stats.notShortest += 1;
    moves = any.moves;
    shortest = false;
    explored = optimal.explored;
  }
  const solution = toPairs(moves);
  if (!replay(board, solution)) throw new Error(`Solver produced an invalid solution (${source})`);

  // The lock must matter: without it the puzzle is shorter, or its best route
  // is no longer allowed once the locks are in place.
  const open: GameState = { capacity: board.capacity, tubes: board.tubes.map(tube => [...tube]) };
  const free = solveOptimal(open, { maxNodes: NODE_BUDGET, timeLimitMs: TIME_BUDGET_MS });
  const freeLength = free.status === 'optimal' ? free.moves.length : -1;
  const freeRouteBlocked = free.status === 'optimal' && !replay(board, toPairs(free.moves));
  if (!(shortest && freeLength >= 0 && (freeLength < solution.length || freeRouteBlocked))) {
    if (shortest) {
      stats.lockIrrelevant += 1;
      return null;
    }
  }
  return { board, solution, shortest, metrics: measureLevel(board, moves, explored), withoutLocks: freeLength, source };
};

const configs: Array<{ colors: number; empties: number; lockedFilled: number; lockedEmpty: number; seeds: number }> = [
  { colors: 3, empties: 2, lockedFilled: 1, lockedEmpty: 0, seeds: 60 },
  { colors: 4, empties: 2, lockedFilled: 1, lockedEmpty: 0, seeds: 60 },
  { colors: 4, empties: 1, lockedFilled: 0, lockedEmpty: 1, seeds: 60 },
  { colors: 5, empties: 2, lockedFilled: 1, lockedEmpty: 0, seeds: 60 },
  { colors: 5, empties: 1, lockedFilled: 1, lockedEmpty: 1, seeds: 60 },
  { colors: 6, empties: 2, lockedFilled: 2, lockedEmpty: 0, seeds: 60 },
  { colors: 6, empties: 1, lockedFilled: 1, lockedEmpty: 1, seeds: 60 },
  { colors: 7, empties: 2, lockedFilled: 2, lockedEmpty: 0, seeds: 60 },
];

const pool: Candidate[] = [];
const isDuplicate = (board: GameState) => pool.some(other => (
  puzzleSignature(other.board) === puzzleSignature(board) && arePuzzlesEquivalent(other.board, board)
));

for (const config of configs) {
  for (let seed = 1; seed <= config.seeds; seed += 1) {
    const board = randomBoard(
      config.colors,
      config.empties,
      config.lockedFilled,
      config.lockedEmpty,
      config.colors * 1_000_003 + config.empties * 7_919 + (config.lockedFilled * 3 + config.lockedEmpty) * 31_337 + seed * 104_729,
    );
    if (isDuplicate(board)) {
      stats.duplicate += 1;
      continue;
    }
    const candidate = evaluate(board, `${config.colors}c${config.empties}e${config.lockedFilled}L${config.lockedEmpty}E#${seed}`);
    if (candidate) pool.push(candidate);
  }
}

// Pick 10 with strictly increasing score, spread over the pool's range.
pool.sort((a, b) => a.metrics.score - b.metrics.score || a.source.localeCompare(b.source));
const minScore = pool[0].metrics.score;
const maxScore = pool[pool.length - 1].metrics.score;
const picked: Candidate[] = [];
let cursor = 0;
for (let index = 0; index < LEVEL_COUNT; index += 1) {
  const target = minScore + (maxScore - minScore) * (index / (LEVEL_COUNT - 1));
  const lastScore = picked.at(-1)?.metrics.score ?? Number.NEGATIVE_INFINITY;
  const latest = pool.length - (LEVEL_COUNT - index);
  while (cursor < latest && (pool[cursor].metrics.score <= lastScore || pool[cursor].metrics.score < target)) cursor += 1;
  while (cursor < pool.length && pool[cursor].metrics.score <= lastScore) cursor += 1;
  if (cursor >= pool.length) throw new Error('Not enough distinct candidates for the pack');
  picked.push(pool[cursor]);
  cursor += 1;
}

const tierFor = (number: number): LevelTier => (number <= 3 ? 'easy' : number <= 7 ? 'medium' : 'hard');

const levels: StoredLevel[] = picked.map((candidate, index) => {
  const number = index + 1;
  return {
    id: `flow-${String(number).padStart(3, '0')}`,
    number,
    tier: tierFor(number),
    board: candidate.board.tubes,
    locks: candidate.board.locks,
    capacity: candidate.board.capacity,
    solution: candidate.solution,
    solutionMoves: candidate.solution.length,
    solutionIsShortest: candidate.shortest,
    stars: starThresholdsFor(candidate.solution.length),
    metrics: candidate.metrics,
    fingerprint: boardFingerprint(candidate.board),
  };
});

const pack: StoredPack = { packId: PACK_ID, formatVersion: 1, levels };
writeFileSync(join(ROOT, 'src/levels/flowLockPack.json'), `${JSON.stringify(pack)}\n`);

const lines: string[] = [];
lines.push('# Renk Akışı — Akış Kilidi paketi raporu');
lines.push('');
lines.push('Bu dosya `npm run levels:flow` ile üretilir; elle düzenlenmez.');
lines.push('');
lines.push('## Kural');
lines.push('');
lines.push('- Bazı tüpler başlangıçta kilitlidir. Kilidin rengindeki dört katman tek bir tüpte tamamlandığında kilit açılır ve bir daha kapanmaz.');
lines.push('- Kilitli tüpe sıvı dökülemez ve kilitli tüpten sıvı alınamaz.');
lines.push('- Kilit durumu tahtadan hesaplanır; geri alma, yeniden başlatma, kayıt, ipucu ve çözücü aynı kuralı kullanır.');
lines.push('');
lines.push('## Yöntem');
lines.push('');
lines.push(`- Her aday A* ile çözülür (${NODE_BUDGET.toLocaleString('tr-TR')} düğüm, ${TIME_BUDGET_MS / 1000} sn). A* bitirirse çözüm kanıtlanmış en kısadır. Sınıra takılırsa yalnızca doğrulanmış bir çözüm saklanır ve "en kısa" denmez.`);
lines.push('- Kilidin önemsiz olduğu adaylar (kilitsiz hali aynı uzunlukta ve aynı yoldan çözülen) alınmaz.');
lines.push('- Kilit renkleri ve tüp sırası dahil eşdeğer bulmacalar tekrar alınmaz.');
lines.push('- Bölümler zorluk puanına göre kesin artan sırada seçilir (puan klasik paketle aynı formül).');
lines.push('');
lines.push('## Aday havuzu');
lines.push('');
lines.push(`Denenen: ${stats.tried}, çözümsüz: ${stats.unsolvable}, sınıra takılan (çözümsüz kaldı): ${stats.limit}, en kısa kanıtlanamayan: ${stats.notShortest}, kilidi önemsiz: ${stats.lockIrrelevant}, eşdeğer: ${stats.duplicate}, havuz: ${pool.length}, pakete alınan: ${levels.length}.`);
lines.push('');
lines.push('## Bölümler');
lines.push('');
lines.push('| No | Kimlik | Renk | Boş | Kilitli tüp | Çözüm | En kısa kanıtlı mı | Kilitsiz en kısa | 3★ ≤ | 2★ ≤ | Arama düğümü | Puan |');
lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
levels.forEach((level, index) => {
  const m = level.metrics;
  lines.push(`| ${level.number} | ${level.id} | ${m.colors} | ${m.emptyTubes} | ${m.lockedTubes ?? 0} | ${level.solutionMoves} | ${level.solutionIsShortest ? 'evet' : 'hayır'} | ${picked[index].withoutLocks} | ${level.stars.three} | ${level.stars.two} | ${m.searchNodes} | ${m.score} |`);
});
lines.push('');
writeFileSync(join(ROOT, 'docs/AKIS-KILIDI-RAPORU.md'), `${lines.join('\n')}`);

console.log(JSON.stringify({ ...stats, pool: pool.length, minScore, maxScore }));
