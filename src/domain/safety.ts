/**
 * Fungsi validasi dan sanitasi terpusat untuk tautan publik, media,
 * warna tema, identitas berkas, tanggal, dan objek cadangan.
 */

const ALLOWED_IMAGE_DATA_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_AUDIO_DATA_MIME = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
]);

const STORAGE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;
const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Pastikan tautan eksternal (misalnya tautan Google Maps) hanya memakai
 * protokol http:// atau https://. Mengembalikan null bila tidak sah.
 */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Pastikan alamat gambar atau audio aman untuk dipasang ke <img src> atau
 * <audio src>. Hanya mengizinkan http(s), atau data URL dengan tipe media
 * yang diizinkan (menolak SVG, HTML, dan javascript:).
 */
export function safeMediaUrl(
  raw: string | null | undefined,
  kind: 'image' | 'audio',
): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:')) {
    const match = /^data:([^;,]+)(?:;[^,]*)?,/i.exec(trimmed);
    if (!match) return null;
    const mime = match[1]!.toLowerCase();
    const allowed = kind === 'image' ? ALLOWED_IMAGE_DATA_MIME : ALLOWED_AUDIO_DATA_MIME;
    return allowed.has(mime) ? trimmed : null;
  }
  return safeHttpUrl(trimmed);
}

/** Pastikan warna tema berformat hex standar (#RGB atau #RRGGBB). */
export function safeHexColor(raw: string | null | undefined, fallback = '#7c4a2d'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : fallback;
}

/** Pastikan id aset aman dipakai sebagai nama berkas di penyimpanan server. */
export function isSafeStorageId(id: string | null | undefined): boolean {
  return typeof id === 'string' && STORAGE_ID_PATTERN.test(id);
}

/** Format tanggal ke Bahasa Indonesia tanpa melempar galat bila tanggal rusak. */
export function formatDateTimeSafe(iso: string | null | undefined, fallback = '-'): string {
  if (typeof iso !== 'string' || !iso.trim()) return fallback;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/**
 * Periksa apakah objek JSON (termasuk anak-anaknya) memuat kunci berbahaya
 * seperti __proto__, constructor, atau prototype.
 */
export function hasDangerousKeys(value: unknown, depth = 0): boolean {
  if (depth > 20 || value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasDangerousKeys(item, depth + 1));
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (DANGEROUS_KEYS.has(key)) return true;
    if (hasDangerousKeys(record[key], depth + 1)) return true;
  }
  return false;
}

/** Pastikan angka milimeter positif dan terbatas sebelum disisipkan ke aturan @page. */
export function safePositiveMm(value: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.round(value * 1000) / 1000
    : fallback;
}
