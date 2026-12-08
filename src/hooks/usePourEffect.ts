import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { ColorId } from '../game/waterSort';
import { getPourMotion } from '../game/pourAnimation';

/** Whole pour: lift and tilt, stream, return. Taps wait until it ends. */
export const POUR_EFFECT_MS = 640;
/** With reduced motion the layers only cross-fade. */
export const POUR_EFFECT_REDUCED_MS = 180;

export interface PourEffect {
  id: number;
  from: number;
  to: number;
  color: ColorId;
  moved: number;
  reduced: boolean;
}

/**
 * Visual-only pour between two tube cells. The game state is already final
 * when this starts; the animation only shows how the liquid got there.
 */
export const usePourEffect = () => {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const tubeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const timerRef = useRef<number | null>(null);
  const idRef = useRef(0);
  const [effect, setEffect] = useState<PourEffect | null>(null);
  const [sourceStyle, setSourceStyle] = useState<CSSProperties | null>(null);
  const [streamStyle, setStreamStyle] = useState<CSSProperties | null>(null);

  const clear = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setEffect(null);
    setSourceStyle(null);
    setStreamStyle(null);
  };

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  /** Returns the time in ms until the pour has finished playing. */
  const trigger = (from: number, to: number, color: ColorId, moved: number, targetFillAfter: number, capacity: number, reduced: boolean) => {
    clear();
    const next: PourEffect = { id: idRef.current + 1, from, to, color, moved, reduced };
    idRef.current = next.id;
    setEffect(next);

    const boardBox = boardRef.current?.getBoundingClientRect();
    const fromBox = tubeRefs.current[from]?.getBoundingClientRect();
    const toBox = tubeRefs.current[to]?.getBoundingClientRect();
    if (!reduced && boardBox && fromBox && toBox) {
      const motion = getPourMotion(boardBox, fromBox, toBox, targetFillAfter, capacity);
      setSourceStyle({
        '--pour-dx': `${motion.dx}px`,
        '--pour-dy': `${motion.dy}px`,
        '--pour-tilt': `${motion.tiltDeg}deg`,
      } as CSSProperties);
      setStreamStyle({
        left: `${motion.stream.left}px`,
        top: `${motion.stream.top}px`,
        height: `${motion.stream.height}px`,
        '--stream-color': `var(--liquid-${color})`,
      } as CSSProperties);
    }

    const duration = reduced ? POUR_EFFECT_REDUCED_MS : POUR_EFFECT_MS;
    timerRef.current = window.setTimeout(() => {
      setEffect(current => (current?.id === next.id ? null : current));
      setSourceStyle(null);
      setStreamStyle(null);
      timerRef.current = null;
    }, duration);
    return duration;
  };

  return { boardRef, tubeRefs, effect, sourceStyle, streamStyle, trigger, clear };
};
