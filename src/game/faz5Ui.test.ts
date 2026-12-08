import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, parsePreferences, shouldReduceMotion } from './preferences';
import { COLOR_IDENTITY, colorLabel, describeTube, isTubeComplete, SYMBOL_PATHS } from './colorSymbols';
import { getBoardLayout, tubeAspect } from './boardLayout';
import { getOpenedLocks, getValidTargets } from './moveTargets';
import {
  CHIME_NOTES,
  getHapticPattern,
  getPourGlugOffsets,
  getSfxProfile,
  MUSIC_MELODY,
  MUSIC_PROGRESSION,
  MUSIC_VOLUME,
} from './sensoryFeedback';
import { createDefaultSave, loadSave, persistSave } from './saveData';
import { applyPour, applyRestart, installLevel, switchPack } from './session';
import { getPackBoard, getPackLevel } from './packs';
import { COLORS, pour, type GameState } from './waterSort';
import { createMemoryStorage } from './testStorage';

describe('Faz 5 preferences', () => {
  it('defaults to no music, no symbols and normal motion', () => {
    expect(parsePreferences(undefined)).toEqual(DEFAULT_PREFERENCES);
    expect(DEFAULT_PREFERENCES).toEqual({ music: false, symbols: false, reduceMotion: false });
  });

  it('keeps only boolean switches', () => {
    expect(parsePreferences({ music: true, symbols: 'yes', reduceMotion: true, extra: 1 })).toEqual({
      music: true,
      symbols: false,
      reduceMotion: true,
    });
  });

  it('reduces motion by the switch or by the system setting', () => {
    expect(shouldReduceMotion(DEFAULT_PREFERENCES, false)).toBe(false);
    expect(shouldReduceMotion(DEFAULT_PREFERENCES, true)).toBe(true);
    expect(shouldReduceMotion({ ...DEFAULT_PREFERENCES, reduceMotion: true }, false)).toBe(true);
  });

  it('survives a save and load, and old saves without it load unchanged', () => {
    const storage = createMemoryStorage();
    const base = createDefaultSave();
    persistSave(storage, base);
    expect(loadSave(storage).save.settings.prefs).toBeUndefined();
    const withPrefs = { ...base, settings: { ...base.settings, prefs: { music: true, symbols: true, reduceMotion: false } } };
    persistSave(storage, withPrefs);
    const loaded = loadSave(storage);
    expect(loaded.notice.kind).toBe('loaded');
    expect(loaded.save.settings.prefs).toEqual({ music: true, symbols: true, reduceMotion: false });
  });
});

describe('colour-blind symbols and tube descriptions', () => {
  it('gives every game colour its own name and its own shape', () => {
    const identities = COLORS.map(color => COLOR_IDENTITY[color]);
    identities.forEach(identity => expect(identity).toBeDefined());
    expect(new Set(identities.map(identity => identity.shape)).size).toBe(COLORS.length);
    expect(new Set(identities.map(identity => identity.name)).size).toBe(COLORS.length);
    identities.forEach(identity => expect(SYMBOL_PATHS[identity.shape]).toMatch(/^M/));
  });

  it('names the shape only when symbols are shown', () => {
    expect(colorLabel('mint', false)).toBe('nane');
    expect(colorLabel('mint', true)).toBe('nane (kare)');
  });

  it('reads layers from the bottom up, free space, completion and locks', () => {
    const state: GameState = {
      capacity: 4,
      tubes: [['mint', 'mint', 'sky'], ['coral', 'coral', 'coral', 'coral'], [], ['sky']],
      locks: [null, null, 'sun', null],
    };
    expect(describeTube(state, 0)).toBe('Tüp 1/4; alttan üste: 2 nane, 1 gök; 1 boş yer');
    expect(describeTube(state, 1)).toBe('Tüp 2/4; alttan üste: 4 mercan; dolu; tamamlandı');
    expect(describeTube(state, 2, { withShape: true })).toBe(
      'Tüp 3/4; boş; kilitli: güneş (baklava) rengiyle dolu bir tüp tamamlanınca açılır',
    );
    expect(describeTube(state, 3, { selected: true })).toBe('Tüp 4/4; alttan üste: 1 gök; 3 boş yer; seçili');
  });

  it('says when a lock is already open', () => {
    const state: GameState = { capacity: 2, tubes: [['sun', 'sun'], []], locks: [null, 'sun'] };
    expect(describeTube(state, 1)).toBe('Tüp 2/2; boş; kilit açık (güneş)');
  });

  it('treats only a full single-colour tube as complete', () => {
    expect(isTubeComplete(['sky', 'sky', 'sky', 'sky'], 4)).toBe(true);
    expect(isTubeComplete(['sky', 'sky', 'sky'], 4)).toBe(false);
    expect(isTubeComplete(['sky', 'sky', 'mint', 'sky'], 4)).toBe(false);
  });
});

describe('board layout', () => {
  const fits = (count: number, width: number, height: number) => {
    const layout = getBoardLayout(count, 4, width, height);
    expect(layout.rows * layout.columns).toBeGreaterThanOrEqual(count);
    expect(layout.rowWidth).toBeLessThanOrEqual(width + 0.5);
    expect(layout.rows * layout.tubeHeight + (layout.rows - 1) * layout.rowGap).toBeLessThanOrEqual(height + 0.5);
    return layout;
  };

  it('keeps small boards on one centred row of large tubes', () => {
    const layout = fits(5, 343, 420);
    expect(layout.rows).toBe(1);
    expect(layout.tubeWidth).toBeGreaterThanOrEqual(56);
  });

  it('fits the largest boards (8 colours, 2 empty, 1 extra) on the smallest phone with touchable tubes', () => {
    [10, 11].forEach((count) => {
      const layout = fits(count, 288, 300);
      // The tap target is the tube cell: the glass plus the gap beside it.
      expect(layout.tubeWidth + layout.gap).toBeGreaterThanOrEqual(44);
      expect(layout.tubeWidth).toBeGreaterThanOrEqual(36);
    });
  });

  it('fits every pack board size on all four checked phone sizes', () => {
    // Board area left on 320×568, 375×812, 390×844 and 430×932 after the header, HUD and controls.
    const areas = [[288, 290], [343, 470], [358, 500], [398, 580]];
    for (let count = 5; count <= 11; count += 1) {
      areas.forEach(([width, height]) => {
        const layout = fits(count, width, height);
        expect(layout.tubeWidth + layout.gap).toBeGreaterThanOrEqual(44);
      });
    }
  });

  it('grows the tube height with the capacity', () => {
    expect(tubeAspect(4)).toBeGreaterThan(tubeAspect(3));
  });
});

describe('valid targets and opened locks', () => {
  const state: GameState = {
    capacity: 4,
    tubes: [['coral', 'coral', 'coral'], ['sky', 'sky', 'sky', 'coral'], ['sky'], []],
    locks: [null, null, 'coral', null],
  };

  it('lists the tubes a real pour accepts, never a locked one', () => {
    expect(getValidTargets(state, 1)).toEqual([0, 3]);
    expect(getValidTargets(state, 0)).toEqual([3]);
    getValidTargets(state, 1).forEach(to => expect(pour(state, 1, to).valid).toBe(true));
  });

  it('leaves out the pour that only reverses the previous move', () => {
    const after = pour(state, 0, 3).state;
    expect(getValidTargets(after, 3)).toContain(0);
    expect(getValidTargets(after, 3, state)).not.toContain(0);
  });

  it('reports the tubes whose lock a pour opened', () => {
    const after = pour(state, 1, 0).state;
    expect(getOpenedLocks(state, after)).toEqual([2]);
    expect(getOpenedLocks(after, pour(after, 2, 1).state)).toEqual([]);
  });
});

describe('Faz 5 sounds and vibration', () => {
  it('keeps the earlier profiles and adds separate select, unlock and finish sounds', () => {
    expect(getSfxProfile('pour')).toMatchObject({ volume: 0.045, durationMs: 170 });
    (['select', 'pour', 'invalid', 'complete', 'unlock', 'solved'] as const).forEach((event) => {
      const profile = getSfxProfile(event);
      expect(profile.volume).toBeLessThanOrEqual(0.05);
      expect(profile.durationMs).toBeLessThanOrEqual(300);
      expect(getHapticPattern(event, true)).not.toBeNull();
      expect(getHapticPattern(event, false)).toBeNull();
    });
    const sounds = (['select', 'unlock', 'solved'] as const).map(event => JSON.stringify([getSfxProfile(event), CHIME_NOTES[event] ?? []]));
    expect(new Set(sounds).size).toBe(3);
  });

  it('plays one glug per poured layer, at most four', () => {
    expect(getPourGlugOffsets(1)).toEqual([0]);
    expect(getPourGlugOffsets(3)).toHaveLength(3);
    expect(getPourGlugOffsets(9)).toHaveLength(4);
  });

  it('keeps the music quiet and made of its own chord loop', () => {
    expect(MUSIC_VOLUME).toBeLessThan(getSfxProfile('select').volume);
    expect(MUSIC_PROGRESSION).toHaveLength(4);
    MUSIC_PROGRESSION.flat().concat(MUSIC_MELODY.filter(Boolean)).forEach((frequency) => {
      expect(frequency).toBeGreaterThan(60);
      expect(frequency).toBeLessThan(1000);
    });
  });
});

describe('Faz 5 fix: restarting an Akış Kilidi level keeps its own level id', () => {
  it('stores the flow level id after a restart, not the classic one', () => {
    let save = { ...switchPack(createDefaultSave(), 'flow'), currentLevel: 2 };
    save = installLevel(save, 2, getPackBoard('flow', 2)!);
    expect(save.session!.levelId).toBe('flow-002');
    const first = getPackLevel('flow', 2)!.solution[0];
    save = applyPour(save, first.from, first.to).save;
    const restarted = applyRestart(save);
    expect(restarted.event).toBe('restarted');
    expect(restarted.save.session!.levelId).toBe('flow-002');
    expect(restarted.save.session!.state).toEqual(getPackBoard('flow', 2));
  });
});
