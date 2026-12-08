/**
 * Display, music and accessibility preferences (Faz 5). Stored in
 * `settings.prefs` of the save; a save without them uses the defaults, so
 * older saves need no conversion. Sound effects and vibration stay in
 * `settings.sensory`; every switch here is separate from those.
 */
export interface Preferences {
  /** Optional calm background music. Off by default. */
  music: boolean;
  /** Draws a shape on every liquid layer and lock, so colours never have to be told apart by hue alone. */
  symbols: boolean;
  /** Short, non-moving animations. The system "reduce motion" setting is honoured as well. */
  reduceMotion: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  music: false,
  symbols: false,
  reduceMotion: false,
};

/** Keeps only known boolean switches; anything else falls back to the default. */
export const parsePreferences = (value: unknown): Preferences => {
  const source = typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
  const pick = (key: keyof Preferences) => (typeof source[key] === 'boolean' ? source[key] as boolean : DEFAULT_PREFERENCES[key]);
  return { music: pick('music'), symbols: pick('symbols'), reduceMotion: pick('reduceMotion') };
};

/** True when animations should be reduced, by the player's switch or by the system setting. */
export const shouldReduceMotion = (prefs: Preferences, systemPrefersReduced: boolean) => prefs.reduceMotion || systemPrefersReduced;
