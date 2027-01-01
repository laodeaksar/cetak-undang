import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';
import path from 'node:path';
import { defineConfig } from 'vite';

const rootDir = import.meta.dirname;

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  plugins: [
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
