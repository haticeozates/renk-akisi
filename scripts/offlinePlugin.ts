/*
 * Build-only Vite plugin: after the production build it writes dist/sw.js
 * with the list of every file to keep offline and a version derived from
 * their contents. Nothing runs on the dev server (apply: 'build'), and the
 * app registers the worker only in production web builds (src/offline).
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';
import { SERVICE_WORKER_TEMPLATE } from './serviceWorkerTemplate';

/** Store / Android source images the web app never loads; not worth 1.9 MB offline. */
export const OFFLINE_EXCLUDE: RegExp[] = [
  /^sw\.js$/,
  /\.map$/,
  /^icons\/icon-1024\.png$/,
  /^icons\/splash\.png$/,
  /(^|\/)\./,
];

export interface BuiltFile {
  path: string;
  content: Uint8Array | string;
}

const toPosix = (path: string) => path.split(sep).join('/').replace(/\\/g, '/');

/** Files to precache, as paths relative to the app's folder (works under any sub-path). */
export const buildPrecacheList = (paths: string[]) => [...new Set(paths.map(toPosix))]
  .filter(path => !OFFLINE_EXCLUDE.some(pattern => pattern.test(path)))
  .sort();

/** Changes whenever any cached file changes, so a new build gets a new cache. */
export const cacheVersion = (files: BuiltFile[]) => {
  const hash = createHash('sha256');
  [...files].sort((a, b) => a.path.localeCompare(b.path)).forEach((file) => {
    hash.update(file.path);
    hash.update('\0');
    hash.update(file.content);
    hash.update('\0');
  });
  return hash.digest('hex').slice(0, 16);
};

export const renderServiceWorker = (list: string[], version: string) => SERVICE_WORKER_TEMPLATE
  .replace('__CACHE_VERSION__', JSON.stringify(version))
  .replace('__PRECACHE_LIST__', JSON.stringify(list, null, 2));

const listFiles = (root: string, dir = root): string[] => readdirSync(dir).flatMap((name) => {
  const full = join(dir, name);
  return statSync(full).isDirectory() ? listFiles(root, full) : [toPosix(relative(root, full))];
});

export const offlinePlugin = (): Plugin => {
  let config: ResolvedConfig;
  return {
    name: 'renk-akisi-offline',
    apply: 'build',
    configResolved(resolved) {
      config = resolved;
    },
    // After everything (bundle and public folder) is on disk.
    closeBundle() {
      const outDir = resolve(config.root, config.build.outDir);
      const list = buildPrecacheList(listFiles(outDir));
      const files = list.map(path => ({ path, content: readFileSync(join(outDir, path)) }));
      const version = cacheVersion(files);
      writeFileSync(join(outDir, 'sw.js'), renderServiceWorker(list, version));
      config.logger.info(`offline: sw.js, ${list.length} dosya, sürüm ${version}`);
    },
  };
};
