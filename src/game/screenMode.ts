export type ScreenMode = 'menu' | 'playing';

export const getInitialScreenMode = (value: string | null): ScreenMode => (
  value === 'playing' || value === 'menu' ? value : 'menu'
);

export const serializeScreenMode = (mode: ScreenMode) => mode;
