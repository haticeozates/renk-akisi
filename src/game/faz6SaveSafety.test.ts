import { describe, expect, it } from 'vitest';
import {
  createDefaultSave,
  loadSave,
  persistSave,
  SAVE_BACKUP_PREFIX,
  SAVE_KEY,
  SAVE_V3_BACKUP_KEY,
  writeBackupOnce,
  type SaveData,
} from './saveData';
import { openSave, writeSave } from './saveGuard';
import { createMemoryStorage } from './testStorage';

/** Storage that refuses writes, like a full device (QuotaExceededError). */
const fullStorage = (initial: Record<string, string> = {}) => {
  const storage = createMemoryStorage(initial);
  return {
    ...storage,
    setItem: () => {
      const error = new Error('The quota has been exceeded.');
      error.name = 'QuotaExceededError';
      throw error;
    },
  };
};

const progressed = (): SaveData => ({
  ...createDefaultSave(),
  currentLevel: 12,
  progress: { ...createDefaultSave().progress, completed: 11 },
  credits: { hints: 9, undos: 7, tubes: 4 },
});

const backups = (data: Map<string, string>) => [...data.keys()].filter(key => key.startsWith(SAVE_BACKUP_PREFIX));

describe('Faz 6 save safety: writing', () => {
  it('reports a failed write (storage full) instead of hiding it', () => {
    expect(persistSave(fullStorage(), progressed())).toBe(false);
    expect(writeSave(fullStorage(), progressed(), 'ok')).toBe('failed');
  });

  it('recovers once there is room again', () => {
    const storage = createMemoryStorage();
    expect(writeSave(storage, progressed(), 'failed')).toBe('ok');
    expect(JSON.parse(storage.data.get(SAVE_KEY)!).currentLevel).toBe(12);
  });

  it('never writes while the save is protected', () => {
    const storage = createMemoryStorage({ [SAVE_KEY]: 'keep me' });
    expect(writeSave(storage, createDefaultSave(), 'read-only')).toBe('read-only');
    expect(storage.data.get(SAVE_KEY)).toBe('keep me');
  });
});

describe('Faz 6 save safety: loading', () => {
  it('keeps a save from a newer version untouched and plays without overwriting it', () => {
    const newer = JSON.stringify({ version: 9, currentLevel: 77, future: true });
    const storage = createMemoryStorage({ [SAVE_KEY]: newer });
    const opened = openSave(() => storage);
    expect(opened.notice).toEqual({ kind: 'unsupported', version: 9 });
    expect(opened.status).toBe('read-only');
    expect(writeSave(storage, opened.save, opened.status)).toBe('read-only');
    expect(storage.data.get(SAVE_KEY)).toBe(newer);
  });

  it('a broken save is backed up before anything else; the original stays until a successful backup exists', () => {
    const storage = createMemoryStorage({ [SAVE_KEY]: '{not json' });
    const opened = openSave(() => storage, new Date('2026-12-08T10:00:00Z'));
    expect(opened.notice.kind).toBe('unreadable');
    expect(opened.status).toBe('ok');
    expect(storage.data.get(`${SAVE_BACKUP_PREFIX}2026-12-08T10:00:00.000Z`)).toBe('{not json');
  });

  it('a broken save that cannot be backed up (storage full) is not overwritten', () => {
    const storage = fullStorage({ [SAVE_KEY]: '{not json' });
    const opened = openSave(() => storage);
    expect(opened.notice).toEqual({ kind: 'unreadable', backupKey: null });
    expect(opened.status).toBe('read-only');
    expect(writeSave(storage, opened.save, opened.status)).toBe('read-only');
    expect(storage.data.get(SAVE_KEY)).toBe('{not json');
  });

  it('a repairable save that cannot be backed up keeps its progress in play but is not overwritten', () => {
    const doc = JSON.parse(JSON.stringify({ ...progressed(), version: 4 }));
    doc.player = 'broken';
    const raw = JSON.stringify(doc);
    const storage = fullStorage({ [SAVE_KEY]: raw });
    const opened = openSave(() => storage);
    expect(opened.notice.kind).toBe('repaired');
    expect(opened.status).toBe('read-only');
    expect(opened.save.currentLevel).toBe(12);
    expect(opened.save.credits).toEqual({ hints: 9, undos: 7, tubes: 4 });
    expect(storage.data.get(SAVE_KEY)).toBe(raw);
  });

  it('opens with a fresh in-memory save when the browser blocks storage', () => {
    const opened = openSave(() => {
      throw new Error('SecurityError: storage disabled');
    });
    expect(opened.status).toBe('unavailable');
    expect(opened.save.currentLevel).toBe(1);
  });

  it('never resets progress silently: a healthy save loads as it is', () => {
    const storage = createMemoryStorage();
    persistSave(storage, progressed());
    const opened = openSave(() => storage);
    expect(opened.notice.kind).toBe('loaded');
    expect(opened.status).toBe('ok');
    expect(opened.save.credits).toEqual({ hints: 9, undos: 7, tubes: 4 });
    expect(opened.save.progress.completed).toBe(11);
  });
});

describe('Faz 6 save safety: migration backups', () => {
  it('writeBackupOnce never overwrites a different existing backup', () => {
    const storage = createMemoryStorage({ key: 'older copy' });
    expect(writeBackupOnce(storage, 'key', 'newer copy')).toBe('key-2');
    expect(storage.data.get('key')).toBe('older copy');
    expect(storage.data.get('key-2')).toBe('newer copy');
    // The same content is not copied twice.
    expect(writeBackupOnce(storage, 'key', 'older copy')).toBe('key');
    expect(storage.data.size).toBe(2);
  });

  it('upgrading a version 3 save keeps an earlier version 3 backup', () => {
    const v3 = JSON.stringify({ ...createDefaultSave(), version: 3, activePack: undefined, parked: undefined, dailyLevels: undefined, tutorialArchive: undefined, currentLevel: 8, progress: { ...createDefaultSave().progress, completed: 7 } });
    const storage = createMemoryStorage({ [SAVE_KEY]: v3, [SAVE_V3_BACKUP_KEY]: 'an earlier v3 backup' });
    const result = loadSave(storage);
    expect(result.notice.kind).toBe('upgraded');
    expect(storage.data.get(SAVE_V3_BACKUP_KEY)).toBe('an earlier v3 backup');
    expect(storage.data.get(`${SAVE_V3_BACKUP_KEY}-2`)).toBe(v3);
    expect(result.save.currentLevel).toBe(8);
    expect(backups(storage.data)).toEqual([]);
  });
});
