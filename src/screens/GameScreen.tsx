import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { AlertTriangle, ArrowLeft, Lightbulb, Map as MapIcon, PlusCircle, RotateCcw, Settings, Star, Undo2 } from 'lucide-react';
import Tube, { type TubeMotion } from '../components/Tube';
import StarRow from '../components/StarRow';
import LiquidSymbol from '../components/LiquidSymbol';
import LockGlyph from '../components/LockGlyph';
import { currentLevelInfo, projectedStars } from '../ui/levelInfo';
import { activePackOf } from '../game/session';
import { PACK_LABELS } from '../game/packs';
import { TIER_LABELS } from '../game/levelPack';
import { isTubeLocked } from '../game/waterSort';
import { colorLabel, describeTube, isTubeComplete } from '../game/colorSymbols';
import { getBoardLayout } from '../game/boardLayout';
import { getPackLevel } from '../game/packs';
import { usePourEffect } from '../hooks/usePourEffect';
import { createInputGate } from '../game/inputGate';
import { createEffectTimers } from '../game/effectTimers';
import type { GameSessionApi, TapOutcome } from '../hooks/useGameSession';

interface GameScreenProps {
  game: GameSessionApi;
  reduceMotion: boolean;
  onLevelMap: () => void;
  onMenu: () => void;
  onSettings: () => void;
  /** True while a pour is still playing; the level-finished window waits for it. */
  onAnimatingChange?: (animating: boolean) => void;
}

const SHAKE_MS = 320;
const CELEBRATE_MS = 1000;
const UNLOCK_MS = 1100;
/** A press that moves farther than this is a drag, not a tap. */
const DRAG_THRESHOLD = 14;

const CLASSIC_TIPS: Record<number, string> = {
  1: 'Bir tüpe dokun, sonra aynı renge ya da boş tüpe dokun.',
  2: 'Renk yalnızca aynı rengin üstüne ya da boş tüpe akar.',
  3: 'Boş tüpü geçici alan gibi kullan: üstteki rengi oraya alıp alttakine ulaş.',
  4: 'Hangi katmanın önce serbest kalacağını düşün; sıra önemli.',
  5: 'Dört renk var: birkaç hamle sonrasını planla, boş tüpleri erken doldurma.',
};
const FLOW_TIPS: Record<number, string> = {
  1: 'Kilitli tüpe dökemez, ondan alamazsın. Rozetteki renkte bir tüpü tamamla; kilit açılır.',
  2: 'Açılan kilit bir daha kapanmaz. Geri alırsan kilit de geri gelir.',
};

interface DragState {
  pointerId: number;
  from: number;
  x: number;
  y: number;
  active: boolean;
}

const GameScreen = ({ game, reduceMotion, onLevelMap, onMenu, onSettings, onAnimatingChange }: GameScreenProps) => {
  const { save, session, generation, prefs } = game;
  const pourFx = usePourEffect();
  const [shakeTube, setShakeTube] = useState<number | null>(null);
  const [celebrateTube, setCelebrateTube] = useState<number | null>(null);
  const [unlocking, setUnlocking] = useState<number[]>([]);
  const [motion, setMotion] = useState<Record<number, TubeMotion>>({});
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const [area, setArea] = useState({ width: 320, height: 320 });
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);
  const timersRef = useRef(createEffectTimers());
  const gateRef = useRef(createInputGate());

  const level = save.currentLevel;
  const pack = activePackOf(save);
  const info = currentLevelInfo(save);
  const definition = getPackLevel(pack, level);
  const moves = session?.moves ?? 0;
  const solved = Boolean(session?.completed);
  const stuck = game.boardStatus === 'stuck';
  const blocked = stuck || game.deadEnd;
  const { hints, undos, tubes } = save.credits;
  const busy = Boolean(pourFx.effect);
  const state = session?.state ?? null;

  const starsNow = projectedStars(info, moves);
  const nextThreshold = info ? (starsNow === 3 ? info.stars.three : starsNow === 2 ? info.stars.two : null) : null;
  const record = save.levelRecords?.[String(level)];
  const onboardingTip = solved ? '' : (pack === 'flow' ? FLOW_TIPS[level] : CLASSIC_TIPS[level]) ?? '';
  const closedLocks = state
    ? (state.locks ?? []).map((key, index) => ({ key, index })).filter(lock => lock.key && isTubeLocked(state, lock.index))
    : [];

  // Measure the free board area; the tube size follows it.
  useLayoutEffect(() => {
    const element = pourFx.boardRef.current;
    if (!element) return undefined;
    const measure = () => {
      const box = element.getBoundingClientRect();
      // Room for the board padding, one cell gap, the lock badges and the lifted tube.
      setArea({ width: Math.max(200, Math.floor(box.width - 36)), height: Math.max(150, Math.floor(box.height - 48)) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [pourFx.boardRef]);

  useEffect(() => () => timersRef.current.clearAll(), []);

  const later = (action: () => void, ms: number) => timersRef.current.later(action, ms);

  /** Drops every running effect: nothing of the old board may play on the new one. */
  const resetEffects = () => {
    timersRef.current.clearAll();
    pourFx.clear();
    gateRef.current.release();
    dragRef.current = null;
    setMotion({});
    setShakeTube(null);
    setCelebrateTube(null);
    setUnlocking([]);
    setDropTarget(null);
  };

  // A new level, another pack or a restarted run (new start board) starts clean.
  const runKey = session?.initialState ?? null;
  useEffect(() => {
    resetEffects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack, level, runKey]);

  // "Animating" is reported in the same render as the pour (see runOutcome),
  // and cleared here once the pour has finished playing.
  useEffect(() => {
    if (!busy) onAnimatingChange?.(false);
  }, [busy, onAnimatingChange]);
  useEffect(() => () => onAnimatingChange?.(false), [onAnimatingChange]);

  const layout = state ? getBoardLayout(state.tubes.length, state.capacity, area.width, area.height) : null;

  const runOutcome = (outcome: TapOutcome) => {
    if (outcome.kind === 'rejected') {
      setShakeTube(outcome.index);
      later(() => setShakeTube(null), SHAKE_MS);
      return;
    }
    if (outcome.kind !== 'poured' || !state) return;
    const { event } = outcome;
    const duration = pourFx.trigger(event.from, event.to, event.color, event.moved, outcome.targetFill, state.capacity, reduceMotion);
    gateRef.current.holdFor(performance.now(), duration);
    onAnimatingChange?.(true);
    setMotion({ [event.from]: { drain: { color: event.color, count: event.moved } }, [event.to]: { fill: event.moved } });
    later(() => setMotion({}), duration);
    const completedTube = event.type === 'solved' || (event.type === 'poured' && event.completedTube);
    if (completedTube) {
      later(() => setCelebrateTube(event.to), Math.round(duration * 0.7));
      later(() => setCelebrateTube(null), Math.round(duration * 0.7) + CELEBRATE_MS);
    }
    if (outcome.openedLocks.length > 0) {
      later(() => setUnlocking(outcome.openedLocks), Math.round(duration * 0.75));
      later(() => setUnlocking([]), Math.round(duration * 0.75) + UNLOCK_MS);
    }
  };

  const handleTubeClick = (index: number) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    // One pour at a time: taps during the animation are ignored, never queued.
    if (!gateRef.current.isOpen(performance.now())) return;
    runOutcome(game.tapTube(index));
  };

  const focusTube = (index: number) => {
    pourFx.tubeRefs.current[index]?.querySelector('button')?.focus();
  };

  const handleTubeKey = (index: number) => (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!state) return;
    const count = state.tubes.length;
    const columns = layout?.columns ?? count;
    const targets: Record<string, number> = {
      ArrowRight: (index + 1) % count,
      ArrowLeft: (index - 1 + count) % count,
      ArrowDown: Math.min(count - 1, index + columns),
      ArrowUp: Math.max(0, index - columns),
      Home: 0,
      End: count - 1,
    };
    if (event.key in targets) {
      event.preventDefault();
      focusTube(targets[event.key]);
    } else if (event.key === 'Escape') {
      game.deselect();
    }
  };

  // Drag and drop: an optional second way to pour. A short press stays a tap.
  const handlePointerDown = (index: number) => (event: PointerEvent<HTMLButtonElement>) => {
    if (!gateRef.current.isOpen(performance.now()) || solved || event.button !== 0) return;
    dragRef.current = { pointerId: event.pointerId, from: index, x: event.clientX, y: event.clientY, active: false };
  };

  const latestRef = useRef({ game, runOutcome });
  latestRef.current = { game, runOutcome };

  // Mounted once; the handlers read the latest game through latestRef.
  useEffect(() => {
    const tubeAt = (x: number, y: number) => {
      const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-tube-index]');
      return element ? Number(element.dataset.tubeIndex) : null;
    };
    const onMove = (event: globalThis.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > DRAG_THRESHOLD) {
        drag.active = true;
        if (latestRef.current.game.selectedTube !== drag.from) {
          const outcome = latestRef.current.game.tapTube(drag.from);
          if (outcome.kind !== 'selected') {
            dragRef.current = null;
            latestRef.current.runOutcome(outcome);
            return;
          }
        }
      }
      if (drag.active) {
        const over = tubeAt(event.clientX, event.clientY);
        setDropTarget(over !== null && over !== drag.from ? over : null);
      }
    };
    const onUp = (event: globalThis.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      dragRef.current = null;
      setDropTarget(null);
      if (!drag.active) return;
      // The click that follows a drag must not count as a second tap.
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
      const over = tubeAt(event.clientX, event.clientY);
      if (!gateRef.current.isOpen(performance.now())) return;
      if (over === null || over === drag.from) {
        latestRef.current.game.deselect();
        return;
      }
      latestRef.current.runOutcome(latestRef.current.game.pourBetween(drag.from, over));
    };
    const onCancel = () => {
      dragRef.current = null;
      setDropTarget(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, []);

  const withEffectCleared = (action: () => void) => () => {
    resetEffects();
    action();
  };

  const undo = withEffectCleared(game.undo);
  const addTube = withEffectCleared(game.addTube);
  const restart = withEffectCleared(game.restart);

  const boardStyle = layout ? {
    '--tube-w': `${layout.tubeWidth}px`,
    '--tube-h': `${layout.tubeHeight}px`,
    '--tube-gap': `${layout.gap}px`,
    '--row-gap': `${layout.rowGap}px`,
    '--row-width': `${layout.rowWidth}px`,
  } as CSSProperties : undefined;

  return (
    <div className={`game-screen ${pack === 'flow' ? 'pack-flow' : 'pack-classic'}`}>
      <header className="game-header">
        <button type="button" className="icon-button" onClick={onMenu} aria-label="Ana menü">
          <ArrowLeft size={20} />
        </button>
        <div className="game-title">
          <span className="game-pack">{PACK_LABELS[pack]}{definition ? ` · ${TIER_LABELS[definition.tier]}` : ''}</span>
          <h1>Seviye {level}</h1>
        </div>
        <button type="button" className="icon-button" onClick={onLevelMap} aria-label="Seviye haritası">
          <MapIcon size={20} />
        </button>
        <button type="button" className="icon-button" onClick={onSettings} aria-label="Ayarlar">
          <Settings size={20} />
        </button>
      </header>

      <section className="hud" aria-label="Bölüm durumu">
        <div className="hud-cell">
          <span>Hamle</span>
          <strong>{moves}</strong>
        </div>
        <div className={`hud-cell hud-stars stars-${starsNow}`}>
          <span className="hud-star-row" aria-hidden="true"><StarRow stars={starsNow} size={17} /></span>
          <small aria-hidden="true">
            {info && nextThreshold !== null ? (
              <>{starsNow}<Star className="inline-star" fill="currentColor" /> için ≤ {nextThreshold} hamle</>
            ) : (
              <>Bitirmek 1<Star className="inline-star" fill="currentColor" /> getirir</>
            )}
          </small>
          <span className="sr-only">
            {info ? `Şu an ${starsNow} yıldız. 3 yıldız için en fazla ${info.stars.three}, 2 yıldız için en fazla ${info.stars.two} hamle.` : ''}
          </span>
        </div>
        <div className="hud-cell">
          <span>En iyi</span>
          <strong>{record?.bestMoves ?? '–'}</strong>
        </div>
      </section>

      {closedLocks.length > 0 && !solved ? (
        <section className="lock-legend" aria-label="Kilitler">
          {closedLocks.map(lock => (
            <span key={lock.index} className="lock-chip">
              <LockGlyph size={13} />
              <span>Tüp {lock.index + 1}</span>
              <ArrowLeft className="lock-chip-arrow" size={12} aria-hidden="true" />
              <span className={`lock-chip-key liquid-${lock.key}`} aria-hidden="true">
                {prefs.symbols && <LiquidSymbol color={lock.key!} size={10} />}
              </span>
              <span>{colorLabel(lock.key!, prefs.symbols)} tüpünü tamamla</span>
            </span>
          ))}
        </section>
      ) : onboardingTip ? (
        <p className="tip-line"><Lightbulb size={15} aria-hidden="true" /> <span>{onboardingTip}</span></p>
      ) : null}

      {!session && (
        <section className="notice-card" aria-live="polite">
          {generation.status === 'failed' ? <AlertTriangle size={22} /> : <Lightbulb size={22} />}
          <div>
            <strong>{generation.status === 'failed' ? 'Seviye hazırlanamadı' : 'Seviye hazırlanıyor…'}</strong>
            <p>
              {generation.status === 'failed'
                ? 'Bu seviye bu pakette bulunamadı. Başka bir seviyeye geçilmedi.'
                : 'Doğrulanmış tahta yükleniyor.'}
            </p>
          </div>
          {generation.status === 'failed' && (
            <div className="notice-actions">
              <button type="button" className="button-secondary" onClick={game.retryGeneration}>
                <RotateCcw size={17} /> Tekrar dene
              </button>
              <button type="button" className="button-secondary" onClick={onMenu}>Menü</button>
            </div>
          )}
        </section>
      )}

      <div ref={pourFx.boardRef} className={`board ${busy ? 'is-pouring' : ''}`} style={boardStyle}>
        {session && state && (
          <div className="tube-rows" role="group" aria-label={`Tüpler: ${state.tubes.length}. Ok tuşlarıyla gez, Enter ile seç ve dök.`}>
            {state.tubes.map((tube, index) => {
              const isSource = pourFx.effect?.from === index;
              return (
                <div
                  key={index}
                  ref={(node) => {
                    pourFx.tubeRefs.current[index] = node;
                  }}
                  className={[
                    'tube-cell',
                    shakeTube === index ? 'is-shaking' : '',
                    isSource && !pourFx.effect?.reduced ? 'is-pouring-source' : '',
                    pourFx.effect?.to === index ? 'is-pouring-target' : '',
                  ].filter(Boolean).join(' ')}
                  style={isSource && pourFx.sourceStyle ? pourFx.sourceStyle : undefined}
                >
                  <Tube
                    index={index}
                    colors={tube}
                    capacity={state.capacity}
                    label={describeTube(state, index, { withShape: prefs.symbols, selected: game.selectedTube === index })}
                    selected={game.selectedTube === index}
                    validTarget={game.validTargets.includes(index)}
                    dropTarget={dropTarget === index}
                    hintRole={game.hintMove?.from === index ? 'from' : game.hintMove?.to === index ? 'to' : undefined}
                    complete={isTubeComplete(tube, state.capacity)}
                    celebrate={celebrateTube === index}
                    lockColor={state.locks?.[index] ?? undefined}
                    locked={isTubeLocked(state, index)}
                    unlocking={unlocking.includes(index)}
                    symbols={prefs.symbols}
                    motion={motion[index]}
                    disabled={solved || busy}
                    onClick={() => handleTubeClick(index)}
                    onKeyDown={handleTubeKey(index)}
                    onPointerDown={handlePointerDown(index)}
                  />
                </div>
              );
            })}
          </div>
        )}
        {pourFx.effect && pourFx.streamStyle && (
          <span key={pourFx.effect.id} className="pour-stream" style={pourFx.streamStyle} aria-hidden="true">
            <span className="pour-stream-core" />
            <span className="pour-splash" />
          </span>
        )}
      </div>

      <p className="game-message" role="status" aria-live="polite">{game.message}</p>

      {session && !solved && blocked && (
        <section className="notice-card notice-stuck" aria-label="Hamle kalmadı">
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <strong>{stuck ? 'Hamle kalmadı' : 'Bu konumdan çözüm yok'}</strong>
            <p>{stuck ? 'Geri al, ek tüp aç ya da seviyeyi yenile.' : 'Çözücü tüm olasılıkları denedi. Geri al, ek tüp aç ya da yenile.'}</p>
          </div>
        </section>
      )}

      <nav className="controls" aria-label="Yardımlar">
        <button type="button" onClick={undo} className={undos <= 0 ? 'is-empty' : ''} aria-label={`Geri al, ${undos} hak`}>
          <Undo2 size={20} aria-hidden="true" />
          <span>Geri Al</span>
          <b aria-hidden="true">{undos}</b>
        </button>
        <button type="button" onClick={addTube} className={tubes <= 0 ? 'is-empty' : ''} aria-label={`Ek tüp, ${tubes} hak`}>
          <PlusCircle size={20} aria-hidden="true" />
          <span>Ek Tüp</span>
          <b aria-hidden="true">{tubes}</b>
        </button>
        <button type="button" onClick={restart} aria-label="Seviyeyi yenile">
          <RotateCcw size={20} aria-hidden="true" />
          <span>Yenile</span>
        </button>
        <button
          type="button"
          onClick={game.requestHint}
          className={hints <= 0 ? 'is-empty' : ''}
          aria-busy={game.hintPending}
          aria-label={`İpucu, ${hints} hak`}
        >
          <Lightbulb size={20} aria-hidden="true" />
          <span>İpucu</span>
          <b aria-hidden="true">{hints}</b>
        </button>
      </nav>
    </div>
  );
};

export default GameScreen;
