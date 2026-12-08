import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SENSORY_SETTINGS,
  deserializeSensorySettings,
  serializeSensorySettings,
} from './sensorySettings';

describe('sensory settings', () => {
  it('uses quiet sound and haptics by default', () => {
    expect(deserializeSensorySettings(null)).toEqual(DEFAULT_SENSORY_SETTINGS);
  });

  it('keeps only boolean sound and haptic values from storage', () => {
    expect(deserializeSensorySettings(JSON.stringify({
      sound: false,
      haptics: true,
      volume: 1,
    }))).toEqual({
      sound: false,
      haptics: true,
    });
  });

  it('falls back safely when saved settings are corrupt', () => {
    expect(deserializeSensorySettings('{bad json')).toEqual(DEFAULT_SENSORY_SETTINGS);
  });

  it('serializes only the public settings shape', () => {
    expect(serializeSensorySettings({ sound: true, haptics: false })).toBe('{"sound":true,"haptics":false}');
  });
});
