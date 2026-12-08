/*
 * Keeps saving honest: the player is told when progress cannot be written,
 * and nothing is written over progress that could not be backed up.
 */
import { loadSave, persistSave, type LoadResult, type SaveData } from './saveData';

type SaveStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** ok: written. failed: the last write failed (storage full?). readOnly: writing is switched off on purpose. */
export type SaveStatus = 'ok' | 'failed' | 'read-only' | 'unavailable';

export interface OpenedSave extends LoadResult {
  storage: SaveStorage;
  status: SaveStatus;
}

/**
 * Opens the save from `getStorage()` (normally localStorage). When storage
 * cannot even be read (blocked by the browser), the game still opens with a
 * fresh in-memory save and says that progress will not be kept.
 */
/** Kept only for this visit when the browser refuses storage. */
const createSessionOnlyStorage = (): SaveStorage => {
  const data = new Map<string, string>();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, String(value));
    },
  };
};

export const openSave = (getStorage: () => SaveStorage, now = new Date()): OpenedSave => {
  try {
    const storage = getStorage();
    const result = loadSave(storage, now);
    return { ...result, storage, status: result.readOnly ? 'read-only' : 'ok' };
  } catch {
    const storage = createSessionOnlyStorage();
    return { ...loadSave(storage, now), storage, status: 'unavailable' };
  }
};

/** Writes unless writing is switched off; returns the new status. */
export const writeSave = (storage: SaveStorage, save: SaveData, status: SaveStatus): SaveStatus => {
  if (status === 'read-only' || status === 'unavailable') return status;
  return persistSave(storage, save) ? 'ok' : 'failed';
};

export const SAVE_STATUS_MESSAGES: Record<Exclude<SaveStatus, 'ok'>, string> = {
  failed: 'İlerleme kaydedilemedi; cihazın depolama alanı dolu olabilir. Oyun açık kaldıkça ilerlemen burada durur ve yer açıldığında yeniden kaydedilir.',
  'read-only': 'Mevcut kaydın korunuyor: yedeklenemediği ya da bu sürüm okuyamadığı için üzerine yazılmıyor. Bu oturumdaki ilerleme kaydedilmeyecek.',
  unavailable: 'Tarayıcı depolamaya izin vermiyor. Oynayabilirsin, ama ilerleme bu cihazda saklanamayacak.',
};
