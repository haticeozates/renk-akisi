import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { offlinePlugin } from './scripts/offlinePlugin';

export default defineConfig({
  // Relative paths: the build also works from a sub-folder (and in the Android app).
  base: './',
  plugins: [react(), offlinePlugin()],
  server: {
    watch: {
      ignored: ['**/android/**', '**/.gradle/**', '**/dist/**'],
    },
  },
  test: {
    environment: 'node',
  },
});
