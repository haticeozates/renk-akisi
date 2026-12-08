interface LockGlyphProps {
  size?: number;
}

/** Padlock with a separate shackle, so the unlock animation can lift it. */
const LockGlyph = ({ size = 14 }: LockGlyphProps) => (
  <svg className="lock-glyph" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path className="lock-shackle" d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <rect className="lock-body" x="5" y="11" width="14" height="10" rx="2.6" fill="currentColor" />
  </svg>
);

export default LockGlyph;
