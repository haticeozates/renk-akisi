import { describe, expect, it } from 'vitest';
import { buildPrecacheList, cacheVersion, renderServiceWorker } from './offlinePlugin';
import { shouldRegisterServiceWorker, type OfflineEnvironment } from '../src/offline/registerServiceWorker';

const SCOPE = 'https://example.test/oyunlar/renk-akisi/';

/** Runs the generated sw.js in a small fake service-worker world. */
const loadWorker = (list: string[], version: string, network: Record<string, string>, stores = new Map<string, Map<string, Response>>()) => {
  const handlers: Record<string, (event: unknown) => void> = {};
  let online = true;
  const fetched: string[] = [];
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return {
        addAll: async (requests: Request[]) => {
          for (const request of requests) {
            const response = await fakeFetch(request);
            store.set(request.url, response);
          }
        },
        match: async (url: string) => store.get(url)?.clone(),
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const fakeFetch = async (request: Request | string) => {
    const url = typeof request === 'string' ? request : request.url;
    fetched.push(url);
    if (!online) throw new TypeError('offline');
    if (!(url in network)) return new Response('missing', { status: 404 });
    return new Response(network[url]);
  };
  const self = {
    registration: { scope: SCOPE },
    location: new URL(`${SCOPE}sw.js`),
    addEventListener: (type: string, handler: (event: unknown) => void) => {
      handlers[type] = handler;
    },
  };
  new Function('self', 'caches', 'fetch', renderServiceWorker(list, version))(self, caches, fakeFetch);

  const lifecycle = async (type: 'install' | 'activate') => {
    let work: Promise<unknown> = Promise.resolve();
    handlers[type]({ waitUntil: (promise: Promise<unknown>) => { work = promise; } });
    await work;
  };
  const request = async (url: string, mode: RequestMode = 'no-cors', method = 'GET') => {
    let answer: Promise<Response> | null = null;
    handlers.fetch({ request: { url, mode, method }, respondWith: (promise: Promise<Response>) => { answer = promise; } });
    return answer ? (await answer as Response) : null; // null: the browser handles it
  };
  return {
    stores,
    fetched,
    install: () => lifecycle('install'),
    activate: () => lifecycle('activate'),
    request,
    goOffline: () => { online = false; },
  };
};

const FILES = ['index.html', 'assets/index-abc.js', 'assets/index-abc.css', 'assets/solver.worker-def.js', 'manifest.webmanifest', 'privacy.html', 'icons/icon-192.png'];
const NETWORK = Object.fromEntries(FILES.map(path => [`${SCOPE}${path}`, `content of ${path}`]));

describe('Faz 6 offline: precache list and version', () => {
  it('keeps every built file except the service worker, source maps and store-only images', () => {
    const list = buildPrecacheList([...FILES, 'sw.js', 'assets/index-abc.js.map', 'icons/icon-1024.png', 'icons/splash.png', '.DS_Store', 'icons\\icon-512.png']);
    expect(list).toEqual([...FILES, 'icons/icon-512.png'].sort());
    expect(list.every(path => !path.startsWith('/'))).toBe(true); // relative: works from a sub-folder
  });

  it('changes the cache version when any file changes, and only then', () => {
    const a = cacheVersion([{ path: 'index.html', content: 'v1' }, { path: 'a.js', content: 'x' }]);
    const same = cacheVersion([{ path: 'a.js', content: 'x' }, { path: 'index.html', content: 'v1' }]);
    const changed = cacheVersion([{ path: 'index.html', content: 'v2' }, { path: 'a.js', content: 'x' }]);
    expect(same).toBe(a);
    expect(changed).not.toBe(a);
  });
});

describe('Faz 6 offline: the generated service worker', () => {
  it('serves the whole game from the cache after the first visit, without a network', async () => {
    const sw = loadWorker(FILES, 'v1', NETWORK);
    await sw.install();
    await sw.activate();
    sw.goOffline();
    for (const path of FILES) {
      const response = await sw.request(`${SCOPE}${path}`);
      expect(await response!.text()).toBe(`content of ${path}`);
    }
    // Opening the app folder itself, with or without a query, gives the game page.
    expect(await (await sw.request(SCOPE, 'navigate'))!.text()).toBe('content of index.html');
    expect(await (await sw.request(`${SCOPE}?utm=x`, 'navigate'))!.text()).toBe('content of index.html');
    // The privacy page stays the privacy page.
    expect(await (await sw.request(`${SCOPE}privacy.html`, 'navigate'))!.text()).toBe('content of privacy.html');
  });

  it('leaves other sites, other folders and non-GET requests to the browser', async () => {
    const sw = loadWorker(FILES, 'v1', NETWORK);
    await sw.install();
    expect(await sw.request('https://other.test/a.js')).toBeNull();
    expect(await sw.request('https://example.test/oyunlar/baska-oyun/index.html')).toBeNull();
    expect(await sw.request(`${SCOPE}index.html`, 'no-cors', 'POST')).toBeNull();
  });

  it('a new version waits and then removes only this app\'s older caches', async () => {
    const stores = new Map<string, Map<string, Response>>();
    stores.set('baska-uygulama-cache', new Map());
    const v1 = loadWorker(FILES, 'v1', NETWORK, stores);
    await v1.install();
    await v1.activate();
    const v2 = loadWorker(FILES, 'v2', NETWORK, stores);
    await v2.install();
    // Installed but not active: the open game still has its v1 files.
    expect([...stores.keys()].sort()).toEqual(['baska-uygulama-cache', 'renk-akisi-offline-v1', 'renk-akisi-offline-v2']);
    await v2.activate();
    expect([...stores.keys()].sort()).toEqual(['baska-uygulama-cache', 'renk-akisi-offline-v2']);
  });

  it('never takes over an open game or reloads it', () => {
    const source = renderServiceWorker(FILES, 'v1');
    expect(source).not.toContain('skipWaiting');
    expect(source).not.toContain('clients.claim');
    expect(source).not.toContain('navigate(');
    expect(source).not.toContain('localStorage');
  });

  it('a failed install (offline) keeps the old version', async () => {
    const stores = new Map<string, Map<string, Response>>();
    const v1 = loadWorker(FILES, 'v1', NETWORK, stores);
    await v1.install();
    await v1.activate();
    const v2 = loadWorker(FILES, 'v2', NETWORK, stores);
    v2.goOffline();
    await expect(v2.install()).rejects.toThrow();
    expect(stores.has('renk-akisi-offline-v1')).toBe(true);
  });
});

describe('Faz 6 offline: where the worker is registered', () => {
  const web: OfflineEnvironment = { production: true, hasServiceWorker: true, native: false, protocol: 'https:', hostname: 'oyun.example' };

  it('registers in a production web build over https or on localhost', () => {
    expect(shouldRegisterServiceWorker(web)).toBe(true);
    expect(shouldRegisterServiceWorker({ ...web, protocol: 'http:', hostname: 'localhost' })).toBe(true);
  });

  it('never on the dev server, inside the Android app or on plain http', () => {
    expect(shouldRegisterServiceWorker({ ...web, production: false })).toBe(false);
    expect(shouldRegisterServiceWorker({ ...web, native: true })).toBe(false);
    expect(shouldRegisterServiceWorker({ ...web, protocol: 'http:', hostname: 'oyun.example' })).toBe(false);
    expect(shouldRegisterServiceWorker({ ...web, hasServiceWorker: false })).toBe(false);
  });
});
