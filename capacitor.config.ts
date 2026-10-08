import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ai.bunker.mobile',
  appName: 'BunkerAI',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
