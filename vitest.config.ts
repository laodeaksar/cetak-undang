import stylex from '@stylexjs/unplugin';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

const rootDir = import.meta.dirname;

export default defineConfig({
  plugins: [
    stylex.vite({
      useCSSLayers: true,
      aliases: {
        '@/*': [path.resolve(rootDir, 'src/*')],
      },
    }),
    react(),
  ],
  resolve: { alias: { '@': path.resolve(rootDir, 'src') } },
  test: { environment: 'node', setupFiles: ['./tests/setup.ts'] },
});
