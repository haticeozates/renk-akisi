/*
 * Builds src/levels/classicPack.json and docs/DENGE-RAPORU.md.
 * Deterministic: same code, same output. Run offline:
 *   npm run levels:generate
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { COLORS, getTutorialLevel, isSolved, pour, type GameState } from '../src/game/waterSort';
import { solveOptimal } from '../src/game/solver';
import { arePuzzlesEquivalent, boardFingerprint, measureLevel, puzzleSignature, type LevelMetrics } from '../src/game/levelMetrics';
import {
  starThresholdsFor,
  tierForLevel,
  TIER_LABELS,
  TIER_RANGES,
  type StoredLevel,
  type StoredPack,
} from '../src/game/levelPack';

const ROOT = process.argv[2] || process.cwd();
const PACK_ID = 'classic-v2';
const LEVEL_COUNT = 100;
const NODE_BUDGET = 400_000;
const TIME_BUDGET_MS = 20_000;

interface Candidate {
  board: GameState;
  solution: Array<[number, number]>;
  metrics: LevelMetrics;
  source: string;
}

const seeded = (seed: number) => {
  let value = seed >>> 0 || 1;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
};

const randomBoard = (colors: number, empties: number, seed: number): GameState => {
  const random = seeded(seed);
  const palette = COLORS.slice(0, colors);
  const pool = palette.flatMap(color => [color, color, color, color]);
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [pool[index], pool[swap]] = [pool[swap], pool[index]];
  }
  const filled = Array.from({ length: colors }, (_, tube) => pool.slice(tube * 4, tube * 4 + 4));
  return { capacity: 4, tubes: [...filled, ...Array.from({ length: empties }, () => [])] };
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

const stats = { tried: 0, unsolvable: 0, limit: 0, trivial: 0, duplicate: 0, accepted: 0 };

const evaluate = (board: GameState, source: string): Candidate | null => {
  stats.tried += 1;
  if (isSolved(board)) {
    stats.trivial += 1;
    return null;
  }
  const result = solveOptimal(board, { maxNodes: NODE_BUDGET, timeLimitMs: TIME_BUDGET_MS });
  if (result.status === 'unsolvable') {
    stats.unsolvable += 1;
    return null;
  }
  if (result.status === 'limit') {
    stats.limit += 1;
    return null;
  }
  const solution = result.moves.map(move => [move.from, move.to] as [number, number]);
  if (!replay(board, solution)) throw new Error(`Solver produced an invalid solution (${source})`);
  return { board, solution, metrics: measureLevel(board, result.moves, result.explored), source };
};

// 1. Tutorials of pack v1, exactly as in earlier versions. They still seed the
//    duplicate check below, so levels 6-100 are picked exactly as in pack v1.
const tutorials: Candidate[] = [];
for (let level = 1; level <= 5; level += 1) {
  const candidate = evaluate(getTutorialLevel(level)!, `tutorial-${level}`);
  if (!candidate) throw new Error(`Tutorial ${level} is not solvable`);
  tutorials.push(candidate);
}

// 2. Candidate pool across colour counts and empty-tube counts.
const configs: Array<{ colors: number; empties: number; seeds: number }> = [
  { colors: 3, empties: 2, seeds: 40 },
  { colors: 4, empties: 2, seeds: 40 },
  { colors: 5, empties: 2, seeds: 40 },
  { colors: 6, empties: 2, seeds: 40 },
  { colors: 7, empties: 2, seeds: 40 },
  { colors: 8, empties: 2, seeds: 60 },
  { colors: 6, empties: 1, seeds: 400 },
  { colors: 7, empties: 1, seeds: 400 },
  { colors: 8, empties: 1, seeds: 600 },
];

const pool: Candidate[] = [];
const isDuplicate = (board: GameState, against: Candidate[]) => against.some(other => (
  puzzleSignature(other.board) === puzzleSignature(board) && arePuzzlesEquivalent(other.board, board)
));

for (const { colors, empties, seeds } of configs) {
  for (let seed = 1; seed <= seeds; seed += 1) {
    const board = randomBoard(colors, empties, colors * 1_000_003 + empties * 7_919 + seed * 104_729);
    if (isDuplicate(board, [...tutorials, ...pool])) {
      stats.duplicate += 1;
      continue;
    }
    const candidate = evaluate(board, `${colors}c${empties}e#${seed}`);
    if (candidate) pool.push(candidate);
  }
}

// 3. Pick 95 levels with strictly increasing difficulty score, spread evenly
//    over the score range of the pool (linear spacing).
pool.sort((a, b) => a.metrics.score - b.metrics.score || a.source.localeCompare(b.source));
const needed = LEVEL_COUNT - tutorials.length;
const minScore = pool[0].metrics.score;
const maxScore = pool[pool.length - 1].metrics.score;
const picked: Candidate[] = [];
let cursor = 0;
for (let index = 0; index < needed; index += 1) {
  const target = minScore + (maxScore - minScore) * (index / (needed - 1));
  const lastScore = picked.at(-1)?.metrics.score ?? Number.NEGATIVE_INFINITY;
  // Leave enough candidates for the remaining slots.
  const latest = pool.length - (needed - index);
  while (cursor < latest && (pool[cursor].metrics.score <= lastScore || pool[cursor].metrics.score < target)) cursor += 1;
  while (cursor < pool.length && pool[cursor].metrics.score <= lastScore) cursor += 1;
  if (cursor >= pool.length) throw new Error('Not enough distinct candidates for the pack');
  picked.push(pool[cursor]);
  cursor += 1;
}

// 4. Faz 4: tutorials 3-5 replaced by simpler boards (fewer moves, gentler
//    steps); levels 1-2 and 6-100 stay byte-identical. The new boards get new
//    ids so saves never confuse them with the old ones.
const REVISED_TUTORIALS: Array<{ number: number; id: string; replaces: string; tubes: string[][] }> = [
  {
    number: 3,
    id: 'classic-003b',
    replaces: 'classic-003',
    // 3 colours, 2 empty tubes: an empty tube as temporary space.
    tubes: [['mint', 'coral', 'coral', 'sky'], ['mint', 'mint', 'coral', 'coral'], ['mint', 'sky', 'sky', 'sky'], [], []],
  },
  {
    number: 4,
    id: 'classic-004b',
    replaces: 'classic-004',
    // 3 colours, more mixing: free the bottom layers in the right order.
    tubes: [['mint', 'coral', 'sky', 'sky'], ['sky', 'mint', 'mint', 'coral'], ['coral', 'coral', 'mint', 'sky'], [], []],
  },
  {
    number: 5,
    id: 'classic-005b',
    replaces: 'classic-005',
    // 4 colours, 2 empty tubes: plan a few moves ahead.
    tubes: [['sky', 'mint', 'sun', 'sun'], ['sky', 'sky', 'coral', 'sun'], ['coral', 'coral', 'coral', 'sky'], ['mint', 'mint', 'mint', 'sun'], [], []],
  },
];

const revised = new Map<number, Candidate & { id: string; replaces: string }>();
for (const tutorial of REVISED_TUTORIALS) {
  const candidate = evaluate({ capacity: 4, tubes: tutorial.tubes }, tutorial.id);
  if (!candidate) throw new Error(`Revised tutorial ${tutorial.number} is not solvable within the budget`);
  revised.set(tutorial.number, { ...candidate, id: tutorial.id, replaces: tutorial.replaces });
}

const ordered = [...tutorials, ...picked].map((candidate, index) => revised.get(index + 1) ?? candidate);
for (let a = 0; a < ordered.length; a += 1) {
  for (let b = a + 1; b < ordered.length; b += 1) {
    if (isDuplicate(ordered[a].board, [ordered[b]])) throw new Error(`Levels ${a + 1} and ${b + 1} are the same puzzle`);
  }
}
stats.accepted = ordered.length;

const levels: StoredLevel[] = ordered.map((candidate, index) => {
  const number = index + 1;
  const replacement = revised.get(number);
  return {
    id: replacement?.id ?? `classic-${String(number).padStart(3, '0')}`,
    ...(replacement ? { replaces: replacement.replaces } : {}),
    number,
    tier: tierForLevel(number),
    board: candidate.board.tubes,
    capacity: candidate.board.capacity,
    solution: candidate.solution,
    solutionMoves: candidate.solution.length,
    solutionIsShortest: true,
    stars: starThresholdsFor(candidate.solution.length),
    metrics: candidate.metrics,
    fingerprint: boardFingerprint(candidate.board),
  };
});

const pack: StoredPack = { packId: PACK_ID, formatVersion: 1, levels };
for (const level of levels) {
  if (!replay({ capacity: level.capacity, tubes: level.board }, level.solution)) throw new Error(`Level ${level.number} does not replay`);
}
writeFileSync(join(ROOT, 'src/levels/classicPack.json'), `${JSON.stringify(pack)}\n`);

// 4. Balance report.
const lines: string[] = [];
lines.push('# Renk Akışı — Klasik paket denge raporu');
lines.push('');
lines.push('Bu dosya `npm run levels:generate` ile üretilir; elle düzenlenmez.');
lines.push('');
lines.push('## Yöntem');
lines.push('');
lines.push('- Her bölümün çözümü A* ile aranır. Tahmin fonksiyonu (her renk için "içinde bulunduğu tüp sayısı − 1" toplamı) hiçbir zaman gerçek hamle sayısını aşmaz ve tutarlıdır; bu yüzden bulunan çözüm **kanıtlanmış en kısa çözümdür**. Sınır: ' + NODE_BUDGET.toLocaleString('tr-TR') + ' düğüm, ' + TIME_BUDGET_MS / 1000 + ' sn. Sınıra takılan veya çözümsüz adaylar pakete alınmaz.');
lines.push('- Her çözüm, oyunun kendi `pour` kuralıyla baştan sona oynatılarak doğrulanır.');
lines.push('- Renk adları ve tüp sırası değiştirilerek aynı kalan bulmacalar aynı sayılır ve tekrar alınmaz.');
lines.push('- Zorluk puanı = en kısa çözüm + karışıklık + 3·log2(arama düğümü) + 2·ortalama seçenek + 8·(2 − boş tüp).');
lines.push('- 6–100 arası bölümler puana göre kesin artan sırada seçilir. "Bir öncekinden zor" yalnızca puan arttığında söylenir.');
lines.push('- Faz 4: öğretici 3–5 daha sade tahtalarla değiştirildi ve yeni kimlik aldı (`classic-003b`, `classic-004b`, `classic-005b`). 1–2 ve 6–100 paket v1 ile birebir aynı. Seviye 6 (puan 15,09) öğreticilerden düşük puanlı; 6–100 değiştirilmediği için bu basamak kalıyor.');
lines.push('- Yıldız: en kısa çözüm L ise 3 yıldız ≤ L + max(1, ⌊0,1·L⌉), 2 yıldız ≤ L + max(3, ⌊0,35·L⌉), aksi halde 1 yıldız.');
lines.push('');
lines.push('## Aday havuzu');
lines.push('');
lines.push(`Denenen: ${stats.tried}, çözümsüz: ${stats.unsolvable}, sınıra takılan: ${stats.limit}, eşdeğer (tekrar): ${stats.duplicate}, havuz: ${pool.length}, pakete alınan: ${stats.accepted}.`);
lines.push('');
lines.push('## Seviye aralıkları');
lines.push('');
lines.push('| Aralık | Zorluk | Renk | Boş tüp | En kısa çözüm | Puan |');
lines.push('|---|---|---|---|---|---|');
for (const range of TIER_RANGES) {
  const slice = levels.filter(level => level.number >= range.from && level.number <= range.to);
  const span = (values: number[]) => `${Math.min(...values)}–${Math.max(...values)}`;
  lines.push(`| ${range.from}–${range.to} | ${TIER_LABELS[range.tier]} | ${span(slice.map(l => l.metrics.colors))} | ${span(slice.map(l => l.metrics.emptyTubes))} | ${span(slice.map(l => l.solutionMoves))} | ${span(slice.map(l => l.metrics.score))} |`);
}
lines.push('');
lines.push('## Bölümler');
lines.push('');
lines.push('| No | Kimlik | Zorluk | Renk | Boş | En kısa | 3★ ≤ | 2★ ≤ | Karışıklık | Ort. seçenek | Arama düğümü | Puan | Öncekinden zor? |');
lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
levels.forEach((level, index) => {
  const previous = levels[index - 1];
  const harder = !previous ? '–' : level.metrics.score > previous.metrics.score ? 'evet' : 'hayır';
  const m = level.metrics;
  lines.push(`| ${level.number} | ${level.id} | ${TIER_LABELS[level.tier]} | ${m.colors} | ${m.emptyTubes} | ${level.solutionMoves} | ${level.stars.three} | ${level.stars.two} | ${m.mixing} | ${m.avgChoices} | ${m.searchNodes} | ${m.score} | ${harder} |`);
});
lines.push('');
writeFileSync(join(ROOT, 'docs/DENGE-RAPORU.md'), `${lines.join('\n')}`);

console.log(JSON.stringify({ ...stats, pool: pool.length, minScore, maxScore }));
