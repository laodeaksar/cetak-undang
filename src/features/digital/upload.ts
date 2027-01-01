/** Unggahan undangan digital: foto diperkecil, musik dibatasi ukurannya. */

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

/**
 * Perkecil gambar ke sisi terpanjang tertentu sebelum disimpan di browser.
 * QRIS dipertahankan PNG agar garis kodenya tetap tajam; foto galeri JPEG.
 */
export async function resizeImageFile(
  file: File,
  maxLongSide: number,
  options: { png?: boolean } = {},
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Berkas ini bukan gambar. Pilih foto/gambar lain.');
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  const objectUrl = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = objectUrl;
  });
  const sourceWidth = bitmap?.width ?? img?.naturalWidth ?? 0;
  const sourceHeight = bitmap?.height ?? img?.naturalHeight ?? 0;
  if (!sourceWidth || !sourceHeight) {
    URL.revokeObjectURL(objectUrl);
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
    URL.revokeObjectURL(objectUrl);
    throw new Error('Gambar tidak bisa diproses di browser ini.');
  }
  if (!options.png) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(bitmap ?? img!, 0, 0, width, height);
  URL.revokeObjectURL(objectUrl);
  return options.png ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);
}

export async function readMusicFile(file: File): Promise<string> {
  if (!file.type.startsWith('audio/')) {
    throw new Error('Berkas musik harus berupa audio, contoh MP3 atau M4A.');
  }
  if (file.size > MAX_MUSIC_BYTES) {
    throw new Error('Musik terlalu besar (maksimal 10 MB). Pilih berkas yang lebih kecil.');
  }
  return readFileAsDataUrl(file);
}
