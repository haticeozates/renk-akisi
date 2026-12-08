interface BrandMarkProps {
  size?: number;
}

/**
 * Renk Akışı logo, matching the app icon (F7 choice "B"): three glass tubes with coral, sun and sky
 * liquid and a falling drop over the navy background. Simplified from the 1024 px icon source so the
 * strokes stay crisp at menu size. Drawn for this game.
 */
const BrandMark = ({ size = 44 }: BrandMarkProps) => (
  <svg className="brand-mark" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="bm-bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#14284f" />
        <stop offset="1" stopColor="#0a1530" />
      </linearGradient>
      <linearGradient id="bm-coral" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ff8a99" />
        <stop offset="1" stopColor="#ff3d55" />
      </linearGradient>
      <linearGradient id="bm-sun" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffe680" />
        <stop offset="1" stopColor="#ffc928" />
      </linearGradient>
      <linearGradient id="bm-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#7fd6ff" />
        <stop offset="1" stopColor="#0098ff" />
      </linearGradient>
      <clipPath id="bm-tube0">
        <path d="M9.75 14.91V34.50A3.84 3.84 0 0 0 17.44 34.50V14.91z" />
      </clipPath>
      <clipPath id="bm-tube1">
        <path d="M20.16 14.91V34.50A3.84 3.84 0 0 0 27.84 34.50V14.91z" />
      </clipPath>
      <clipPath id="bm-tube2">
        <path d="M30.56 14.91V34.50A3.84 3.84 0 0 0 38.25 34.50V14.91z" />
      </clipPath>
    </defs>
    <rect x="0" y="0" width="48" height="48" rx="14" fill="url(#bm-bg)" />
    <path d="M9.75 14.91V34.50A3.84 3.84 0 0 0 17.44 34.50V14.91z" fill="#ffffff" fillOpacity="0.07" />
    <rect x="9.75" y="19.59" width="7.69" height="20.41" fill="url(#bm-coral)" clipPath="url(#bm-tube0)" />
    <path d="M9.75 14.91V34.50A3.84 3.84 0 0 0 17.44 34.50V14.91z" fill="none" stroke="#e8f1ff" strokeOpacity="0.85" strokeWidth="1.3" strokeLinejoin="round" />
    <path d="M9.15 14.91h8.89" stroke="#e8f1ff" strokeOpacity="0.92" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M20.16 14.91V34.50A3.84 3.84 0 0 0 27.84 34.50V14.91z" fill="#ffffff" fillOpacity="0.07" />
    <rect x="20.16" y="26.16" width="7.69" height="13.84" fill="url(#bm-sun)" clipPath="url(#bm-tube1)" />
    <path d="M20.16 14.91V34.50A3.84 3.84 0 0 0 27.84 34.50V14.91z" fill="none" stroke="#e8f1ff" strokeOpacity="0.85" strokeWidth="1.3" strokeLinejoin="round" />
    <path d="M19.56 14.91h8.89" stroke="#e8f1ff" strokeOpacity="0.92" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M30.56 14.91V34.50A3.84 3.84 0 0 0 38.25 34.50V14.91z" fill="#ffffff" fillOpacity="0.07" />
    <rect x="30.56" y="19.59" width="7.69" height="20.41" fill="url(#bm-sky)" clipPath="url(#bm-tube2)" />
    <path d="M30.56 14.91V34.50A3.84 3.84 0 0 0 38.25 34.50V14.91z" fill="none" stroke="#e8f1ff" strokeOpacity="0.85" strokeWidth="1.3" strokeLinejoin="round" />
    <path d="M29.96 14.91h8.89" stroke="#e8f1ff" strokeOpacity="0.92" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M24 5.9c1 1.7 1.9 3 1.9 4a1.9 1.9 0 0 1-3.8 0c0-1 .9-2.3 1.9-4z" fill="url(#bm-sun)" />
  </svg>
);

export default BrandMark;
