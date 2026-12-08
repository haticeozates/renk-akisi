import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { Check } from 'lucide-react';
import type { ColorId } from '../game/waterSort';
import LiquidSymbol from './LiquidSymbol';
import LockGlyph from './LockGlyph';

export interface TubeMotion {
  /** Layers that left this tube in the pour that is playing (drawn draining away). */
  drain?: { color: ColorId; count: number };
  /** Top layers that arrived in this tube in the pour that is playing (drawn filling in). */
  fill?: number;
}

interface TubeProps {
  index: number;
  colors: ColorId[];
  capacity: number;
  label: string;
  selected: boolean;
  /** A tube the selected one can pour into right now. */
  validTarget?: boolean;
  /** Hovered target while dragging. */
  dropTarget?: boolean;
  hintRole?: 'from' | 'to';
  complete?: boolean;
  celebrate?: boolean;
  /** Akış Kilidi key colour of this tube, if it has a lock. */
  lockColor?: ColorId;
  /** True while the lock is closed. */
  locked?: boolean;
  unlocking?: boolean;
  symbols: boolean;
  motion?: TubeMotion;
  disabled?: boolean;
  onClick: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
}

/**
 * One glass tube. Layers are drawn from the bottom (index 0) up; neighbours of
 * the same colour join into one body of liquid, and the top layer gets a
 * meniscus. With symbols on, every layer also shows the colour's shape.
 */
const Tube = ({
  index,
  colors,
  capacity,
  label,
  selected,
  validTarget,
  dropTarget,
  hintRole,
  complete,
  celebrate,
  lockColor,
  locked = false,
  unlocking,
  symbols,
  motion,
  disabled,
  onClick,
  onKeyDown,
  onPointerDown,
}: TubeProps) => {
  const drain = motion?.drain;
  const fillFrom = motion?.fill ? colors.length - motion.fill : colors.length;
  const layers: Array<{ color: ColorId; draining?: boolean; filling?: boolean }> = colors.map((color, slot) => ({
    color,
    filling: slot >= fillFrom,
  }));
  if (drain) {
    for (let count = 0; count < drain.count && layers.length < capacity; count += 1) layers.push({ color: drain.color, draining: true });
  }

  const classes = [
    'tube',
    selected ? 'is-selected' : '',
    validTarget ? 'is-target' : '',
    dropTarget ? 'is-drop' : '',
    hintRole ? `is-hint-${hintRole}` : '',
    complete ? 'is-complete' : '',
    celebrate ? 'is-celebrating' : '',
    lockColor ? 'has-lock' : '',
    locked ? 'is-locked' : '',
    unlocking ? 'is-unlocking' : '',
  ].filter(Boolean).join(' ');

  return (
    <button
      className={classes}
      type="button"
      data-tube-index={index}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      aria-disabled={disabled || undefined}
      aria-pressed={selected}
      aria-label={label}
      style={lockColor ? { '--key-color': `var(--liquid-${lockColor})` } as CSSProperties : undefined}
    >
      {lockColor && (locked || unlocking) && (
        <span className="tube-lock" aria-hidden="true">
          <span className={`tube-lock-key liquid-${lockColor}`}>
            {symbols && <LiquidSymbol color={lockColor} size={11} />}
          </span>
          <LockGlyph size={13} />
        </span>
      )}
      {complete && (
        <span className="tube-check" aria-hidden="true"><Check size={12} strokeWidth={3} /></span>
      )}
      <span className="tube-glass" aria-hidden="true">
        <span className="tube-liquid" style={{ '--capacity': capacity } as CSSProperties}>
          {layers.map((layer, slot) => {
            const below = layers[slot - 1];
            const above = layers[slot + 1];
            const joinBelow = below && below.color === layer.color && !below.draining && !layer.draining;
            const isTop = !above || above.draining !== layer.draining;
            return (
              <span
                key={`${slot}-${layer.color}-${layer.draining ? 'd' : 'k'}`}
                className={[
                  'layer',
                  `liquid-${layer.color}`,
                  joinBelow ? 'join-below' : '',
                  isTop ? 'is-top' : '',
                  layer.draining ? 'is-draining' : '',
                  layer.filling ? 'is-filling' : '',
                ].filter(Boolean).join(' ')}
                style={{ '--slot': slot } as CSSProperties}
              >
                {symbols && <LiquidSymbol color={layer.color} />}
              </span>
            );
          })}
        </span>
        <span className="tube-shine" />
      </span>
    </button>
  );
};

export default Tube;
