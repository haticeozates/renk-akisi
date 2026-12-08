/// <reference types="vite/client" />
/*
 * Offline support for the web version. The service worker is registered only
 * in a production web build: never on the dev server, never inside the
 * Android app (Capacitor serves its bundled files itself), never on plain
 * http (except localhost, for testing a build).
 */
export interface OfflineEnvironment {
  production: boolean;
  hasServiceWorker: boolean;
  native: boolean;
  protocol: string;
  hostname: string;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export const shouldRegisterServiceWorker = (env: OfflineEnvironment) => (
  env.production
  && env.hasServiceWorker
  && !env.native
  && (env.protocol === 'https:' || LOCAL_HOSTS.has(env.hostname))
);

const isNativeApp = () => {
  const capacitor = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return capacitor?.isNativePlatform?.() === true;
};

export const registerOfflineSupport = () => {
  if (typeof window === 'undefined') return;
  const env: OfflineEnvironment = {
    production: import.meta.env.PROD,
    hasServiceWorker: 'serviceWorker' in navigator,
    native: isNativeApp(),
    protocol: window.location.protocol,
    hostname: window.location.hostname,
  };
  if (!shouldRegisterServiceWorker(env)) {
    // A worker left behind by a production build on this address must not
    // answer for the dev server.
    if (!env.production && env.hasServiceWorker) {
      void navigator.serviceWorker.getRegistrations()
        .then(registrations => registrations.forEach(registration => void registration.unregister()))
        .catch(() => undefined);
    }
    return;
  }
  const register = () => {
    // Relative URL: the worker and its scope follow the folder the game is served from.
    navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch(() => undefined);
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
};
