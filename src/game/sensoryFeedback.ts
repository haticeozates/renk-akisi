/*
 * Sound effects, calm background music and vibration. Every sound is
 * synthesised with Web Audio at run time (oscillators, filtered noise); the
 * game ships no recorded audio, so there is no third-party audio licence.
 */
export type SensoryEvent = 'select' | 'pour' | 'invalid' | 'complete' | 'unlock' | 'solved';

export interface SfxProfile {
  volume: number;
  durationMs: number;
  frequency: number;
  endFrequency: number;
  filterFrequency: number;
  noiseAmount: number;
}

const hapticPatterns: Record<SensoryEvent, number | number[]> = {
  select: 4,
  pour: 8,
  invalid: [10, 24, 10],
  complete: [16, 34, 18],
  unlock: [12, 30, 12, 30, 22],
  solved: [18, 40, 18, 40, 28],
};

const sfxProfiles: Record<SensoryEvent, SfxProfile> = {
  select: {
    volume: 0.03,
    durationMs: 70,
    frequency: 620,
    endFrequency: 760,
    filterFrequency: 1800,
    noiseAmount: 0,
  },
  pour: {
    volume: 0.045,
    durationMs: 170,
    frequency: 320,
    endFrequency: 180,
    filterFrequency: 900,
    noiseAmount: 0.56,
  },
  invalid: {
    volume: 0.035,
    durationMs: 90,
    frequency: 180,
    endFrequency: 120,
    filterFrequency: 420,
    noiseAmount: 0.12,
  },
  complete: {
    volume: 0.05,
    durationMs: 220,
    frequency: 420,
    endFrequency: 660,
    filterFrequency: 1200,
    noiseAmount: 0.28,
  },
  unlock: {
    volume: 0.045,
    durationMs: 120,
    frequency: 880,
    endFrequency: 520,
    filterFrequency: 2400,
    noiseAmount: 0.18,
  },
  solved: {
    volume: 0.05,
    durationMs: 260,
    frequency: 392,
    endFrequency: 587,
    filterFrequency: 1600,
    noiseAmount: 0.1,
  },
};

/** Bell notes (Hz) played after the base sound; a pentatonic scale keeps them calm. */
export const CHIME_NOTES: Partial<Record<SensoryEvent, number[]>> = {
  complete: [587.33, 880],
  unlock: [523.25, 659.25, 783.99, 1046.5],
  solved: [392, 493.88, 587.33, 739.99, 987.77],
};

/** Calm four-chord loop for the optional music (Hz, low register). */
export const MUSIC_PROGRESSION: number[][] = [
  [146.83, 220, 293.66, 369.99],
  [123.47, 185, 246.94, 293.66],
  [98, 196, 246.94, 293.66],
  [110, 164.81, 220, 277.18],
];
/** Sparse bell line over the chords, one note per half chord (0 = rest). */
export const MUSIC_MELODY: number[] = [587.33, 0, 739.99, 659.25, 0, 587.33, 493.88, 0];
export const MUSIC_CHORD_SECONDS = 6;
/** Music stays far below the effects. */
export const MUSIC_VOLUME = 0.018;

export const getHapticPattern = (event: SensoryEvent, enabled: boolean) => (
  enabled ? hapticPatterns[event] : null
);

export const getSfxProfile = (event: SensoryEvent) => sfxProfiles[event];

/** A pour of several layers sounds like that many short glugs. */
export const getPourGlugOffsets = (moved: number) => Array.from({ length: Math.max(1, Math.min(4, moved)) }, (_, index) => index * 0.075);

export const triggerHapticFeedback = (event: SensoryEvent, enabled: boolean) => {
  const pattern = getHapticPattern(event, enabled);
  if (!pattern || typeof navigator === 'undefined') return;
  // Browsers refuse (and log) vibration before the first user tap.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  navigator.vibrate?.(pattern);
};

let audioContext: AudioContext | null = null;
let suspendedByPage = false;

const getContext = () => {
  if (typeof window === 'undefined') return null;
  const AudioContextCtor = window.AudioContext || (window as Window & {
    webkitAudioContext?: typeof AudioContext;
  }).webkitAudioContext;
  if (!AudioContextCtor) return null;
  try {
    audioContext ||= new AudioContextCtor();
    if (audioContext.state === 'suspended' && !suspendedByPage) void audioContext.resume();
    return audioContext;
  } catch {
    audioContext = null;
    return null;
  }
};

/** Wakes the audio context inside a user gesture (browsers block audio until then). */
export const resumeAudio = () => {
  if (suspendedByPage || !audioContext) return;
  if (audioContext.state === 'suspended') void audioContext.resume();
};

const playTone = (context: AudioContext, profile: SfxProfile, event: SensoryEvent, start: number) => {
  const duration = profile.durationMs / 1000;
  const gain = context.createGain();
  const filter = context.createBiquadFilter();
  const oscillator = context.createOscillator();

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(profile.volume, start + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  filter.type = event === 'invalid' ? 'lowpass' : 'bandpass';
  filter.frequency.setValueAtTime(profile.filterFrequency, start);
  filter.Q.setValueAtTime(event === 'pour' ? 0.65 : 1.4, start);

  oscillator.type = event === 'complete' || event === 'solved' || event === 'select' ? 'sine' : 'triangle';
  oscillator.frequency.setValueAtTime(profile.frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(profile.endFrequency, start + duration);
  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);

  if (profile.noiseAmount > 0) {
    const sampleCount = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < sampleCount; index += 1) {
      const fade = 1 - index / sampleCount;
      data[index] = (Math.random() * 2 - 1) * profile.noiseAmount * fade;
    }
    const source = context.createBufferSource();
    const noiseGain = context.createGain();
    noiseGain.gain.setValueAtTime(profile.volume * 0.42, start);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.buffer = buffer;
    source.connect(noiseGain);
    noiseGain.connect(filter);
    source.start(start);
    source.stop(start + duration);
  }
};

const playBell = (context: AudioContext, frequency: number, start: number, volume: number, length = 0.6) => {
  const gain = context.createGain();
  const oscillator = context.createOscillator();
  const overtone = context.createOscillator();
  const overtoneGain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, start);
  overtone.type = 'sine';
  overtone.frequency.setValueAtTime(frequency * 2.01, start);
  overtoneGain.gain.setValueAtTime(0.25, start);
  oscillator.connect(gain);
  overtone.connect(overtoneGain);
  overtoneGain.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  overtone.start(start);
  oscillator.stop(start + length);
  overtone.stop(start + length);
};

export const playSensorySfx = (event: SensoryEvent, enabled: boolean, detail: { moved?: number } = {}) => {
  if (!enabled || suspendedByPage) return;
  const context = getContext();
  if (!context) return;
  try {
    const now = context.currentTime;
    const profile = getSfxProfile(event);
    if (event === 'pour') {
      getPourGlugOffsets(detail.moved ?? 1).forEach((offset, index) => {
        playTone(context, { ...profile, frequency: profile.frequency * (1 + index * 0.08), volume: profile.volume * (1 - index * 0.12) }, event, now + offset);
      });
    } else {
      playTone(context, profile, event, now);
    }
    (CHIME_NOTES[event] ?? []).forEach((frequency, index) => {
      playBell(context, frequency, now + 0.06 + index * (event === 'solved' ? 0.11 : 0.08), profile.volume * 0.7);
    });
  } catch {
    audioContext = null;
  }
};

/* ---- Optional background music ---- */

interface MusicState {
  master: GainNode;
  timer: number;
  step: number;
}

let music: MusicState | null = null;

const scheduleChord = (context: AudioContext, state: MusicState, start: number) => {
  const chord = MUSIC_PROGRESSION[state.step % MUSIC_PROGRESSION.length];
  const length = MUSIC_CHORD_SECONDS;
  chord.forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = index === 0 ? 'sine' : 'triangle';
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.detune.setValueAtTime((index % 2 === 0 ? -1 : 1) * 4, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(index === 0 ? 0.9 : 0.55, start + 1.8);
    gain.gain.linearRampToValueAtTime(0.0001, start + length + 1.2);
    oscillator.connect(gain);
    gain.connect(state.master);
    oscillator.start(start);
    oscillator.stop(start + length + 1.3);
  });
  [0, 1].forEach((half) => {
    const note = MUSIC_MELODY[(state.step * 2 + half) % MUSIC_MELODY.length];
    if (!note) return;
    const at = start + half * (length / 2) + 0.8;
    const gain = context.createGain();
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(note, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 2.4);
    oscillator.connect(gain);
    gain.connect(state.master);
    oscillator.start(at);
    oscillator.stop(at + 2.5);
  });
  state.step += 1;
};

export const isMusicPlaying = () => music !== null;

export const startMusic = () => {
  if (music || suspendedByPage) return;
  const context = getContext();
  if (!context) return;
  try {
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, context.currentTime);
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, context.currentTime);
    master.gain.linearRampToValueAtTime(MUSIC_VOLUME, context.currentTime + 2);
    master.connect(filter);
    filter.connect(context.destination);
    const state: MusicState = { master, timer: 0, step: 0 };
    let next = context.currentTime + 0.1;
    const tick = () => {
      // Keep one chord scheduled ahead of the clock.
      while (next < context.currentTime + MUSIC_CHORD_SECONDS) {
        scheduleChord(context, state, next);
        next += MUSIC_CHORD_SECONDS;
      }
    };
    tick();
    state.timer = window.setInterval(tick, 1000);
    music = state;
  } catch {
    music = null;
  }
};

export const stopMusic = () => {
  if (!music) return;
  const state = music;
  music = null;
  window.clearInterval(state.timer);
  const context = audioContext;
  if (!context) return;
  try {
    const now = context.currentTime;
    state.master.gain.cancelScheduledValues(now);
    state.master.gain.setValueAtTime(Math.max(0.0001, state.master.gain.value), now);
    state.master.gain.linearRampToValueAtTime(0.0001, now + 0.6);
    window.setTimeout(() => state.master.disconnect(), 800);
  } catch {
    state.master.disconnect();
  }
};

/**
 * Called when the app goes to the background (or comes back): everything
 * stops, and nothing plays until the page is visible again.
 */
export const setPageAudioSuspended = (suspended: boolean) => {
  suspendedByPage = suspended;
  if (suspended) {
    stopMusic();
    if (audioContext && audioContext.state === 'running') void audioContext.suspend();
  } else if (audioContext && audioContext.state === 'suspended') {
    void audioContext.resume();
  }
};

export const isPageAudioSuspended = () => suspendedByPage;
