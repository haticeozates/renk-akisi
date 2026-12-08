import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.renkakisi.game',
  appName: 'Renk Akışı',
  webDir: 'dist',
  bundledWebRuntime: false,
  // Faz 7: WebView'in ilk karesi beyaz değil, oyunun lacivert zemini olsun.
  backgroundColor: '#0b1630',
  server: {
    androidScheme: 'https',
  },
};

export default config;
