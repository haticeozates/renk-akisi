import { COLOR_IDENTITY, SYMBOL_PATHS } from '../game/colorSymbols';
import type { ColorId } from '../game/waterSort';

interface LiquidSymbolProps {
  color: ColorId;
  size?: number;
  className?: string;
}

/** The shape that stands for a colour in the colour-blind mode. Decorative: the tube label says it in words. */
const LiquidSymbol = ({ color, size = 14, className = 'liquid-symbol' }: LiquidSymbolProps) => {
  const identity = COLOR_IDENTITY[color];
  if (!identity) return null;
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={SYMBOL_PATHS[identity.shape]} />
    </svg>
  );
};

export default LiquidSymbol;
