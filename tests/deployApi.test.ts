import { describe, expect, it } from 'vitest';
import { assetHash, contentTypeFor } from '../scripts/deploy-cloudflare-api.mjs';

// Regresi 2 Januari 2027: aset ter-upload sebagai
// application/octet-stream membuat browser menolak CSS dan modul JS,
// halaman tampil tanpa gaya dan berhenti di "Memuat proyek…".
describe('tipe MIME aset deploy', () => {
  it('CSS dan JS bertipe yang diterima browser', () => {
    expect(contentTypeFor('assets/index-abc.css')).toContain('text/css');
    expect(contentTypeFor('assets/index-abc.js')).toContain('javascript');
  });

  it('font, ikon, dan teks bertipe benar', () => {
    expect(contentTypeFor('assets/font.woff2')).toBe('font/woff2');
    expect(contentTypeFor('assets/font.ttf')).toBe('font/ttf');
    expect(contentTypeFor('favicon.svg')).toBe('image/svg+xml');
    expect(contentTypeFor('robots.txt')).toContain('text/plain');
  });

  it('hash berubah mengikuti tipe agar aset salah tipe ter-upload ulang', () => {
    const content = Buffer.from('isi');
    const hash = assetHash('assets/index-abc.css', content);
    expect(hash).toHaveLength(32);
    expect(assetHash('assets/index-abc.css', content)).toBe(hash);
    expect(assetHash('assets/index-abc.js', content)).not.toBe(hash);
  });
});
