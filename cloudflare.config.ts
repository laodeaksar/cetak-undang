import type { CloudflareConfig } from '@cloudflare/vite-plugin';

// Konfigurasi deploy Cloudflare Worker untuk CetakUndang.
// Deploy hanya atas perintah pemilik: pnpm deploy (lihat RILIS.md).
// Variabel lingkungan Supabase (VITE_SUPABASE_URL dan
// VITE_SUPABASE_ANON_KEY) diisi saat build/deploy, bukan ditulis di
// berkas ini.
const config: CloudflareConfig = {
  worker: {
    name: 'cetak-undang',
    compatibilityDate: '2026-01-01',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: 'src/server.ts',
  },
};

export default config;
