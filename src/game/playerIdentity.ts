export const PLAYER_NAME_STORAGE_KEY = 'renk-akisi-player-name';
export const PLAYER_ID_STORAGE_KEY = 'renk-akisi-player-id';
export const MAX_PLAYER_NAME_LENGTH = 18;

const GUEST_ALPHABET_SIZE = 36 ** 6;
const PLAYER_ID_ALPHABET_SIZE = 36 ** 10;

type NameStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const createGuestPlayerName = (random: () => number = Math.random) => {
  const value = Math.floor(random() * GUEST_ALPHABET_SIZE)
    .toString(36)
    .padStart(6, '0')
    .slice(-6)
    .toUpperCase();

  return `User-${value}`.slice(0, MAX_PLAYER_NAME_LENGTH);
};

const cleanName = (name: string | null | undefined) => (name || '').trim().slice(0, MAX_PLAYER_NAME_LENGTH);

export const getOrCreatePlayerName = (
  storage: NameStorage,
  random: () => number = Math.random,
) => {
  const savedName = cleanName(storage.getItem(PLAYER_NAME_STORAGE_KEY));
  if (savedName) return savedName;

  const guestName = createGuestPlayerName(random);
  storage.setItem(PLAYER_NAME_STORAGE_KEY, guestName);
  return guestName;
};

export const resolveEditablePlayerName = (
  draftName: string,
  currentName: string,
  random: () => number = Math.random,
) => {
  const cleanedDraft = cleanName(draftName);
  if (cleanedDraft) return cleanedDraft;

  const cleanedCurrentName = cleanName(currentName);
  return cleanedCurrentName || createGuestPlayerName(random);
};

export const getOrCreatePlayerId = (
  storage: NameStorage,
  random: () => number = Math.random,
) => {
  const savedId = (storage.getItem(PLAYER_ID_STORAGE_KEY) || '').trim();
  if (/^player_[a-z0-9]{10}$/.test(savedId)) return savedId;

  const id = Math.floor(random() * PLAYER_ID_ALPHABET_SIZE)
    .toString(36)
    .padStart(10, '0')
    .slice(-10)
    .toLowerCase();
  const playerId = `player_${id}`;
  storage.setItem(PLAYER_ID_STORAGE_KEY, playerId);
  return playerId;
};
