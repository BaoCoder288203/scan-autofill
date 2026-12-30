import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const RN_SHIM_IDS = new Set([
  'react-native',
  'expo-camera',
  'expo-file-system',
  'expo-status-bar',
  'react-native-webview',
  'react-native-svg',
  'react-native-safe-area-context',
]);

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'rn-test-shim',
      enforce: 'pre',
      resolveId(id) {
        if (RN_SHIM_IDS.has(id)) {
          return `\0rn-shim:${id}`;
        }
        return null;
      },
      load(id) {
        if (id.startsWith('\0rn-shim:')) {
          return 'export default {};';
        }
        return null;
      },
    },
  ],
  resolve: {
    alias: {
      '@scan-core': path.resolve(__dirname, 'packages/scan-core/src'),
      '@ui-fragma': path.resolve(__dirname, 'packages/ui-fragma/src'),
      '@fixtures': path.resolve(__dirname, 'fixtures'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: [],
    include: [
      'packages/**/*.test.{ts,tsx}',
      'apps/**/*.test.{ts,tsx}',
      'tests/**/*.test.{ts,tsx}',
    ],
    exclude: ['tests/e2e/**', 'node_modules/**', '**/node_modules/**'],
  },
});
