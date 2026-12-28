import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ai.bunker.mobile',
  appName: 'BunkerAI',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    // The page itself is https://localhost, the node answers over HTTP.
    allowMixedContent: true,
  },
};

export default config;
