import { isSafeRasterImageMime } from '@/domain/safety';

/** Unggahan undangan digital: foto diperkecil, musik dibatasi ukurannya. */

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_MUSIC_BYTES = 10 * 1024 * 1024;

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Berkas tidak bisa dibaca.'));
    reader.onerror = () => reject(new Error('Berkas tidak bisa dibaca.'));
    reader.readAsDataURL(file);
  });
}

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/m4a',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
]);

const AUDIO_MIME_BY_EXT: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
};

function normalizedAudioMime(file: File): string | null {
  const rawType = file.type.trim().toLowerCase();
  if (rawType === 'audio/mp3') return 'audio/mpeg';
  if (rawType === 'audio/x-m4a' || rawType === 'audio/m4a') return 'audio/mp4';
  if (ALLOWED_AUDIO_MIME_TYPES.has(rawType)) return rawType;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return AUDIO_MIME_BY_EXT[ext] ?? null;
}

/**
 * Perkecil gambar ke sisi terpanjang tertentu sebelum disimpan di browser.
 * QRIS dipertahankan PNG agar garis kodenya tetap tajam; foto galeri JPEG.
 */
export async function resizeImageFile(
  file: File,
  maxLongSide: number,
  options: { png?: boolean } = {},
): Promise<string> {
  if (!isSafeRasterImageMime(file.type)) {
    throw new Error('Format gambar tidak didukung. Pilih foto JPG, PNG, WebP, atau GIF.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 15 MB). Pilih foto yang lebih kecil.');
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = bitmap
      ? null
      : await new Promise<HTMLImageElement | null>((resolve) => {
          const image = new window.Image();
          image.onload = () => resolve(image);
          image.onerror = () => resolve(null);
          image.src = objectUrl;
        });
    const sourceWidth = bitmap?.width ?? img?.naturalWidth ?? 0;
    const sourceHeight = bitmap?.height ?? img?.naturalHeight ?? 0;
    if (!sourceWidth || !sourceHeight) {
      throw new Error('Gambar tidak bisa dibaca. Coba berkas gambar lain.');
    }
    const long = Math.max(sourceWidth, sourceHeight);
    const ratio = long > maxLongSide ? maxLongSide / long : 1;
    const width = Math.max(1, Math.round(sourceWidth * ratio));
    const height = Math.max(1, Math.round(sourceHeight * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Gambar tidak bisa diproses di browser ini.');
    }
    if (!options.png) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(bitmap ?? img!, 0, 0, width, height);
    return options.png ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    bitmap?.close();
    URL.revokeObjectURL(objectUrl);
  }
}

export async function readMusicFile(file: File): Promise<string> {
  const mime = normalizedAudioMime(file);
  if (!mime) {
    throw new Error('Format musik harus MP3, M4A, OGG, atau WAV agar bisa diputar dan diterbitkan.');
  }
  if (file.size > MAX_MUSIC_BYTES) {
    throw new Error('Musik terlalu besar (maksimal 10 MB). Pilih berkas yang lebih kecil.');
  }
  const dataUrl = await readFileAsDataUrl(file);
  // Pastikan header data URL memakai tipe MIME standar yang diterima server.
  return dataUrl.replace(/^data:[^;,]*/i, `data:${mime}`);
}
