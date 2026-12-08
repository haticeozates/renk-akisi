export interface SensorySettings {
  sound: boolean;
  haptics: boolean;
}

export const SENSORY_SETTINGS_STORAGE_KEY = 'renk-akisi-sensory-settings';

export const DEFAULT_SENSORY_SETTINGS: SensorySettings = {
  sound: true,
  haptics: true,
};

export const deserializeSensorySettings = (value: string | null): SensorySettings => {
  if (!value) return DEFAULT_SENSORY_SETTINGS;

  try {
    const parsed = JSON.parse(value) as Partial<SensorySettings>;
    return {
      sound: typeof parsed.sound === 'boolean' ? parsed.sound : DEFAULT_SENSORY_SETTINGS.sound,
      haptics: typeof parsed.haptics === 'boolean' ? parsed.haptics : DEFAULT_SENSORY_SETTINGS.haptics,
    };
  } catch {
    return DEFAULT_SENSORY_SETTINGS;
  }
};

export const serializeSensorySettings = (settings: SensorySettings) => JSON.stringify({
  sound: settings.sound,
  haptics: settings.haptics,
});
