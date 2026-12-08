import { getAllPackLevels, getPackBoard, getPackId, getPackLevel, getPackLevelCount } from './packs';

/* The 100-level classic pack (no locks). Thin wrappers over ./packs. */

export const CLASSIC_PACK_ID = getPackId('classic');
export const CLASSIC_LEVEL_COUNT = getPackLevelCount('classic');

export const getClassicLevel = (number: number) => getPackLevel('classic', number);

export const getAllClassicLevels = () => getAllPackLevels('classic');

export const getClassicBoard = (number: number) => getPackBoard('classic', number);
