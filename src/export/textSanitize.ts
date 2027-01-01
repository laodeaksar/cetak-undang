import type { PDFFont } from 'pdf-lib';

/**
 * Normalisasi teks sebelum disematkan ke PDF agar karakter tersembunyi atau
 * simbol hasil salin-tempel dari WhatsApp/Excel (mis. zero-width space,
 * emoji, tanda petik khusus) tidak membuat pembuatan PDF gagal.
 */
export function normalizeTextForPdf(text: string): string {
  return text
    // Hapus karakter tak terlihat / arah teks / soft hyphen.
    .replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '')
    // Samakan berbagai spasi Unicode ke spasi biasa.
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    // Ganti tanda petik dan tanda pisah khusus yang kadang tidak ada di font.
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...');
}

/**
 * Pastikan setiap karakter dalam teks bisa di-encode oleh font PDF yang dipakai.
 * Jalur cepat langsung mengembalikan teks bila seluruhnya sudah didukung.
 */
export function sanitizeTextForFont(text: string, font: PDFFont): string {
  const normalized = normalizeTextForPdf(text);
  if (!normalized) return '';
  try {
    font.encodeText(normalized);
    return normalized;
  } catch {
    let out = '';
    for (const char of normalized) {
      if (char === '\n' || char === '\r') {
        out += char;
        continue;
      }
      try {
        font.encodeText(char);
        out += char;
      } catch {
        // Lewati karakter (seperti emoji) yang tidak punya glyph di font PDF.
      }
    }
    return out;
  }
}
