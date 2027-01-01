import { cloudflare } from '@cloudflare/vite-plugin';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';
import path from 'node:path';
import { defineConfig } from 'vite';

const rootDir = import.meta.dirname;

export default defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tanstackStart(),
    stylex.vite({
      useCSSLayers: true,
      aliases: {
        '@/*': [path.resolve(rootDir, 'src/*')],
      },
    }),
    react(),
  ],
  resolve: {
    alias: { '@': path.resolve(rootDir, 'src') },
  },
});
