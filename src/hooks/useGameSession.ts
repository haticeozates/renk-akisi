import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getExactStateKey, isTubeLocked, type GameState, type Move } from '../game/waterSort';
import { getOpenedLocks, getValidTargets } from '../game/moveTargets';
import { colorName } from '../game/colorSymbols';
import { DEFAULT_PREFERENCES, type Preferences } from '../game/preferences';
import { getPackBoard, getPackLevel, getPackLevelCount, PACK_LABELS, type PackKind } from '../game/packs';
import { createHintPlan, getPlannedHint, type HintPlan, type HintResult } from '../game/solver';
import { getBoardStatus } from '../game/gameStatus';
import { type LoadNotice, type SaveData } from '../game/saveData';
import { openSave, writeSave, type SaveStatus } from '../game/saveGuard';
import {
  applyExtraTube,
  applyPour,
  applyRestart,
  activePackOf,
  applyUndo,
  claimDaily as claimDailyAction,
  consumeHint,
  hintStillApplies,
  installLevel,
  openLevel as openLevelAction,
  switchPack as switchPackAction,
  type PourEvent,
} from '../game/session';
import { getDailySnapshot } from '../game/dailyProgress';
import { isPackFullySolved, missingLevels } from '../game/packCompletion';
import { playSensorySfx, triggerHapticFeedback, type SensoryEvent } from '../game/sensoryFeedback';
import { resolveEditablePlayerName } from '../game/playerIdentity';
import type { PaletteMode } from '../game/paletteMode';
import type { ScreenMode } from '../game/screenMode';
import type { SensorySettings } from '../game/sensorySettings';
import { SolverCancelledError, SolverClient } from '../services/solverClient';

export type GenerationState =
  | { status: 'idle' }
  | { status: 'failed'; level: number };

export type TapOutcome =
  | { kind: 'none' }
  | { kind: 'selected' }
  | { kind: 'rejected'; index: number }
  | { kind: 'poured'; event: Extract<PourEvent, { type: 'poured' | 'solved' }>; openedLocks: number[]; targetFill: number };

interface Analysis {
  key: string;
  result: HintResult;
}

const DEFAULT_MESSAGE = 'Bir tüp seç, sonra dökmek istediğin tüpe dokun.';

const lockedMessage = (save: SaveData, index: number) => {
  const key = save.session?.state.locks?.[index];
  return key
    ? `Bu tüp kilitli. ${colorName(key).replace(/^./, letter => letter.toLocaleUpperCase('tr'))} rengiyle dolu bir tüp tamamlayınca açılır.`
    : 'Bu tüp kilitli.';
};

const noticeMessage = (notice: LoadNotice) => {
  switch (notice.kind) {
    case 'migrated':
    case 'upgraded':
      return 'Oyun 100 seviyelik klasik pakete geçti. Eski ilerlemen silinmedi; Rekorlar ekranında arşivde duruyor.';
    case 'repaired':
      return 'Kaydın bir kısmı okunamadı ve onarıldı; eski hali yedeklendi.';
    case 'unreadable':
      return notice.backupKey
        ? 'Kayıt okunamadı. Eski hali silinmedi, yedeklendi; oyun güvenli bir kayıtla açıldı.'
        : 'Kayıt okunamadı ve yedeklenemedi; eski hali silinmedi ve üzerine yazılmayacak.';
    case 'unsupported':
      return 'Bu kayıt oyunun daha yeni bir sürümüne ait. Kaydın olduğu gibi korunuyor.';
    default:
      return DEFAULT_MESSAGE;
  }
};

export const completionMessage = (summary: { isRecord: boolean; stars: number }) => (
  `Seviye tamamlandı! ${summary.stars} yıldız.${summary.isRecord ? ' Yeni en iyi hamle.' : ''}`
);

const describeHintFailure = (result: HintResult) => {
  if (result.status === 'unsolvable') return 'Bu konumdan çözüm yok. Geri al, ek tüp ekle veya seviyeyi yenile.';
  if (result.status === 'limit') return 'Güvenilir bir ipucu hesaplanamadı. İpucu hakkın düşmedi.';
  return 'Bu tahta zaten çözüldü.';
};

export const useGameSession = () => {
  const initial = useMemo(() => openSave(() => window.localStorage), []);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(initial.status);
  const saveStatusRef = useRef<SaveStatus>(initial.status);
  const [save, setSaveState] = useState<SaveData>(initial.save);
  const saveRef = useRef(save);
  const clientRef = useRef<SolverClient | null>(null);
  const [message, setMessage] = useState(() => noticeMessage(initial.notice));
  const [generation, setGeneration] = useState<GenerationState>({ status: 'idle' });
  const [selectedTube, setSelectedTubeState] = useState<number | null>(null);
  // The selection is read from a ref, so two quick taps never see a stale value.
  const selectedRef = useRef<number | null>(null);
  const setSelectedTube = (index: number | null) => {
    selectedRef.current = index;
    setSelectedTubeState(index);
  };
  const [hintMove, setHintMove] = useState<Move | null>(null);
  const [hintPending, setHintPending] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  // Background analyses still running for older boards, and whether the player is waiting for a hint.
  const pendingAnalysesRef = useRef(new Set<object>());
  const hintPendingRef = useRef(false);
  // The solution behind the last hint; following it can never loop.
  const planRef = useRef<HintPlan | null>(null);

  const getClient = () => {
    clientRef.current ||= new SolverClient();
    return clientRef.current;
  };

  const commit = useCallback((next: SaveData) => {
    saveRef.current = next;
    setSaveState(next);
  }, []);

  useEffect(() => {
    const next = writeSave(initial.storage, save, saveStatusRef.current);
    if (next !== saveStatusRef.current) {
      saveStatusRef.current = next;
      setSaveStatus(next);
    }
  }, [save, initial.storage]);

  useEffect(() => () => {
    clientRef.current?.dispose();
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
  }, []);

  const session = save.session;
  const boardKey = session ? getExactStateKey(session.state) : null;
  const previousBoard = session?.history.at(-1) ?? null;
  const boardStatus = session ? getBoardStatus(session.state, previousBoard) : null;
  const deadEnd = Boolean(
    session && !session.completed && analysis && analysis.key === boardKey && analysis.result.status === 'unsolvable',
  );

  const validTargets = useMemo(
    () => (session && !session.completed && selectedTube !== null
      ? getValidTargets(session.state, selectedTube, session.history.at(-1) ?? null)
      : []),
    [session, selectedTube],
  );

  const clearSelection = () => {
    setSelectedTube(null);
    setHintMove(null);
  };

  // Install the fixed, pre-verified board of the current level when there is none.
  const requestGeneration = useCallback((level: number) => {
    const pack = activePackOf(saveRef.current);
    const board = getPackBoard(pack, level);
    if (!board) {
      setGeneration({ status: 'failed', level });
      setMessage(`Seviye ${level} ${PACK_LABELS[pack]} paketinde yok. Başka bir seviyeye geçilmedi.`);
      return;
    }
    const definition = getPackLevel(pack, level);
    // The stored solution is verified; hints from the start board follow it.
    planRef.current = definition ? createHintPlan(board, definition.solution) : null;
    commit(installLevel(saveRef.current, level, board));
    setGeneration({ status: 'idle' });
  }, [commit]);

  useEffect(() => {
    if (save.session) return;
    if (generation.status !== 'idle') return;
    requestGeneration(save.currentLevel);
  }, [generation.status, requestGeneration, save.currentLevel, save.session]);

  // Analyse every new board in the background: a proven dead end is shown,
  // and the result doubles as an instant hint.
  useEffect(() => {
    if (!session || session.completed || !boardKey) return;
    if (analysis?.key === boardKey) return;
    const state = session.state;
    const planned = getPlannedHint(planRef.current, state);
    if (planned) {
      setAnalysis({ key: boardKey, result: planned });
      return;
    }
    // A search for a board that is already gone only keeps the worker busy:
    // stop it, unless the player is waiting for a hint from the same worker.
    const pendingAnalyses = pendingAnalysesRef.current;
    if (pendingAnalyses.size > 0 && !hintPendingRef.current) {
      getClient().cancelAll();
      pendingAnalyses.clear();
    }
    const token = {};
    pendingAnalyses.add(token);
    getClient().hint(state)
      .then((result) => {
        const current = saveRef.current.session;
        if (!current || getExactStateKey(current.state) !== boardKey) return;
        rememberResult(state, result);
      })
      .catch(() => undefined)
      .finally(() => {
        pendingAnalyses.delete(token);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardKey]);

  function rememberResult(state: GameState, result: HintResult) {
    if (result.status === 'hint') planRef.current = createHintPlan(state, result.solution);
    setAnalysis({ key: getExactStateKey(state), result });
  }

  const playFeedback = (event: SensoryEvent, detail: { moved?: number } = {}) => {
    const { sound, haptics } = saveRef.current.settings.sensory;
    playSensorySfx(event, sound, detail);
    triggerHapticFeedback(event, haptics);
  };

  const showHintMove = (move: Move) => {
    setHintMove(move);
    setSelectedTube(move.from);
    setMessage(`İpucu: parlayan tüp ${move.to + 1}. tüpe aksın.`);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setHintMove(null), 2600);
  };

  /** Returns false when the board changed meanwhile (the hint is dropped, no credit spent). */
  const applyHintResult = (state: GameState, result: HintResult) => {
    const current = saveRef.current;
    if (!current.session || !hintStillApplies(current, state)) return false;
    if (result.status !== 'hint') {
      setMessage(describeHintFailure(result));
      return true;
    }
    const previous = current.session.history.at(-1);
    if (previous) {
      const next = applyPour(current, result.move.from, result.move.to);
      if (next.event.type === 'reverse-blocked') {
        setMessage('Çözüm yolu son hamleyi geri almaktan geçiyor. Geri Al\'ı kullan; ipucu hakkın düşmedi.');
        return true;
      }
    }
    commit(consumeHint(current));
    showHintMove(result.move);
    return true;
  };

  const requestHint = () => {
    const current = saveRef.current;
    const currentSession = current.session;
    if (!currentSession || currentSession.completed || hintPending) return;
    if (current.credits.hints <= 0) {
      setMessage('İpucu hakkın bitti. Seviyeleri 2-3 yıldızla bitirerek yenisini kazanabilirsin.');
      return;
    }
    const state = currentSession.state;
    const key = getExactStateKey(state);
    const known = analysis && analysis.key === key ? analysis.result : getPlannedHint(planRef.current, state);
    if (known) {
      applyHintResult(state, known);
      return;
    }
    setHintPending(true);
    hintPendingRef.current = true;
    setMessage('İpucu hesaplanıyor…');
    getClient().hint(state)
      .then((result) => {
        rememberResult(state, result);
        if (!applyHintResult(state, result)) setMessage('Tahta değiştiği için ipucu iptal edildi. İpucu hakkın düşmedi.');
      })
      .catch((error) => {
        if (!(error instanceof SolverCancelledError)) setMessage('İpucu hesaplanamadı. İpucu hakkın düşmedi.');
      })
      .finally(() => {
        hintPendingRef.current = false;
        setHintPending(false);
      });
  };

  const attemptPour = (from: number, to: number): TapOutcome => {
    const current = saveRef.current;
    const before = current.session?.state;
    const { save: next, event } = applyPour(current, from, to);
    clearSelection();
    if (event.type === 'invalid' && event.reason === 'locked') {
      playFeedback('invalid');
      setMessage(lockedMessage(current, isTubeLocked(current.session!.state, from) ? from : to));
      return { kind: 'rejected', index: to };
    }
    if (event.type === 'invalid' || event.type === 'ignored') {
      playFeedback('invalid');
      setMessage('Bu hamle olmaz. Renkler uyuşmalı ve hedefte yer olmalı.');
      return { kind: 'rejected', index: to };
    }
    if (event.type === 'reverse-blocked') {
      playFeedback('invalid');
      setMessage('Bu dökme son hamleni geri alır. Bunun için Geri Al\'ı kullan.');
      return { kind: 'rejected', index: to };
    }

    commit(next);
    const after = next.session!.state;
    const openedLocks = before ? getOpenedLocks(before, after) : [];
    playFeedback('pour', { moved: event.moved });
    if (event.type === 'solved') {
      playFeedback('solved');
      setMessage(completionMessage(event.summary));
    } else if (openedLocks.length > 0) {
      playFeedback('unlock');
      setMessage(openedLocks.length > 1 ? 'Kilitler açıldı! Bu tüpler artık kullanılabilir.' : `Kilit açıldı! Tüp ${openedLocks[0] + 1} artık kullanılabilir.`);
    } else if (event.completedTube) {
      playFeedback('complete');
      setMessage('Harika! Bir tüp tamamen doldu.');
    } else {
      setMessage(`${event.moved} katman aktı.`);
    }
    return { kind: 'poured', event, openedLocks, targetFill: after.tubes[to]?.length ?? 0 };
  };

  /** Drag and drop: pours straight from one tube into another (taps keep working as before). */
  const pourBetween = (from: number, to: number): TapOutcome => {
    const currentSession = saveRef.current.session;
    if (!currentSession || currentSession.completed || from === to) return { kind: 'none' };
    return attemptPour(from, to);
  };

  const deselect = () => {
    if (selectedRef.current === null) return;
    clearSelection();
    setMessage(DEFAULT_MESSAGE);
  };

  const tapTube = (index: number): TapOutcome => {
    const current = saveRef.current;
    const currentSession = current.session;
    if (!currentSession || currentSession.completed) return { kind: 'none' };
    const selectedTube = selectedRef.current;

    if (boardStatus === 'stuck') {
      playFeedback('invalid');
      clearSelection();
      setMessage('Anlamlı hamle kalmadı. Geri al, ek tüp kullan veya seviyeyi yenile.');
      return { kind: 'none' };
    }

    if (selectedTube === null) {
      if (isTubeLocked(currentSession.state, index)) {
        playFeedback('invalid');
        setMessage(lockedMessage(current, index));
        return { kind: 'rejected', index };
      }
      if (currentSession.state.tubes[index].length === 0) {
        playFeedback('invalid');
        setMessage('Önce dolu bir tüp seç.');
        return { kind: 'rejected', index };
      }
      setSelectedTube(index);
      setHintMove(null);
      playFeedback('select');
      setMessage('Şimdi dökmek istediğin tüpü seç.');
      return { kind: 'selected' };
    }

    if (selectedTube === index) {
      deselect();
      return { kind: 'none' };
    }

    return attemptPour(selectedTube, index);
  };

  const undo = () => {
    const { save: next, event } = applyUndo(saveRef.current);
    if (event === 'nothing-to-undo') setMessage('Geri alınacak hamle yok.');
    else if (event === 'no-credits') setMessage('Geri alma hakkın bitti. Seviyeleri 3 yıldızla bitirerek yenisini kazanabilirsin.');
    else if (event === 'undone') {
      commit(next);
      clearSelection();
      setMessage('Son hamle geri alındı.');
    }
  };

  const addTube = () => {
    const { save: next, event } = applyExtraTube(saveRef.current);
    if (event === 'no-credits') setMessage('Ek tüp hakkın bitti. Günlük ödülden yenisini alabilirsin.');
    else if (event === 'limit') setMessage('Her seviyede en fazla 1 ek tüp kullanılabilir.');
    else if (event === 'added') {
      commit(next);
      clearSelection();
      setMessage('Ek boş tüp eklendi. Geri almak bu tüpü kaldırmaz.');
    }
  };

  const restart = () => {
    const { save: next, event } = applyRestart(saveRef.current);
    if (event === 'ignored') return;
    getClient().cancelAll();
    commit(next);
    clearSelection();
    setGeneration({ status: 'idle' });
    setMessage('Seviye yenilendi.');
  };

  const goToLevel = (level: number) => {
    const { save: next, event } = openLevelAction(saveRef.current, level);
    if (event === 'locked') {
      setMessage('Bu seviye henüz kilitli.');
      return false;
    }
    if (event === 'missing') {
      setMessage(`Seviye ${level} bu pakette yok.`);
      return false;
    }
    getClient().cancelAll();
    commit(next);
    clearSelection();
    setAnalysis(null);
    setGeneration({ status: 'idle' });
    setMessage(`Seviye ${level} açıldı.`);
    return true;
  };

  /**
   * After the last level there is no next one: returns 'pack-complete' when
   * every level is solved, 'last-level' when some are still missing.
   */
  const nextLevel = (): 'opened' | 'locked' | 'pack-complete' | 'last-level' => {
    const current = saveRef.current.currentLevel;
    const pack = activePackOf(saveRef.current);
    const count = getPackLevelCount(pack);
    if (current >= count) {
      goToLevel(current);
      const records = saveRef.current.levelRecords;
      if (isPackFullySolved(records, count)) {
        setMessage(`${PACK_LABELS[pack]} paketi tamamlandı! İstediğin seviyeyi yeniden oynayıp yıldız ve rekorlarını geliştirebilirsin.`);
        return 'pack-complete';
      }
      const missing = missingLevels(records, count);
      setMessage(`Son seviyeyi çözdün. Paketi tamamlamak için ${missing.length} seviye kaldı (ilki: Seviye ${missing[0]}).`);
      return 'last-level';
    }
    return goToLevel(current + 1) ? 'opened' : 'locked';
  };

  const retryGeneration = () => {
    if (generation.status !== 'failed') return;
    requestGeneration(generation.level);
  };

  const claimDaily = () => {
    const daily = getDailySnapshot(saveRef.current.daily);
    const { save: next, event } = claimDailyAction(saveRef.current);
    if (!event) {
      setMessage(daily.solvedToday >= daily.target ? 'Günlük ödül bugün alındı.' : `İsteğe bağlı günlük hedef: bugün ${daily.target} farklı seviye tamamla.`);
      return;
    }
    commit(next);
    setMessage('Günlük ödül alındı: ipucu, geri alma ve ek tüp eklendi.');
  };

  /** Plays the other pack; each pack keeps its own level, board and records. */
  const switchPack = (target: PackKind) => {
    const current = saveRef.current;
    if (activePackOf(current) === target) return;
    getClient().cancelAll();
    planRef.current = null;
    commit(switchPackAction(current, target));
    clearSelection();
    setAnalysis(null);
    setGeneration({ status: 'idle' });
    setMessage(target === 'flow'
      ? 'Akış Kilidi: kilitli tüp, kilidin rengindeki tüp tamamlanınca açılır.'
      : 'Klasik pakete dönüldü.');
  };

  const updatePrefs = (patch: Partial<Preferences>) => {
    const current = saveRef.current;
    const prefs = { ...DEFAULT_PREFERENCES, ...current.settings.prefs, ...patch };
    commit({ ...current, settings: { ...current.settings, prefs } });
  };

  const updateSettings = (patch: Partial<{ palette: PaletteMode; screen: ScreenMode; sensory: SensorySettings }>) => {
    const current = saveRef.current;
    commit({ ...current, settings: { ...current.settings, ...patch } });
  };

  const renamePlayer = (draft: string) => {
    const current = saveRef.current;
    const name = resolveEditablePlayerName(draft, current.player.name);
    commit({ ...current, player: { ...current.player, name } });
    setMessage(`${name} adı kaydedildi.`);
    return name;
  };

  return {
    save,
    session,
    message,
    saveStatus,
    generation,
    selectedTube,
    validTargets,
    prefs: { ...DEFAULT_PREFERENCES, ...save.settings.prefs },
    hintMove,
    hintPending,
    boardStatus,
    deadEnd,
    tapTube,
    pourBetween,
    deselect,
    undo,
    addTube,
    restart,
    goToLevel,
    nextLevel,
    retryGeneration,
    requestHint,
    claimDaily,
    switchPack,
    updateSettings,
    updatePrefs,
    renamePlayer,
  };
};

export type GameSessionApi = ReturnType<typeof useGameSession>;
