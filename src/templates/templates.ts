import type {
  OrnamentKind,
  TemplateDef,
  TemplateElementDef,
  TemplatePageDef,
  TextFont,
} from '@/domain/template';
import type { EventType } from '@/domain/project';

/**
 * Template bawaan CetakUndang. Semua ornamen digambar sendiri sebagai
 * bentuk geometris sederhana di kode (lihat ASET.md di folder ini);
 * tidak ada aset unduhan dan tidak menyalin desain berhak cipta.
 * Ukuran acuan 120 x 180 mm; elemen diskalakan ke kertas proyek saat disalin.
 */

const W = 120;
const H = 180;

interface Palette {
  bg: string;
  primary: string;
  secondary: string;
  text: string;
}

function text(
  yMm: number,
  heightMm: number,
  value: string,
  options: {
    fieldKey?: string;
    fontSizeMm?: number;
    fontFamily?: TextFont;
    color: string;
    bold?: boolean;
    italic?: boolean;
    letterSpacingMm?: number;
    align?: 'left' | 'center' | 'right';
    xMm?: number;
    widthMm?: number;
    layer?: number;
  },
): TemplateElementDef {
  return {
    kind: 'teks',
    xMm: options.xMm ?? 12,
    yMm,
    widthMm: options.widthMm ?? W - 24,
    heightMm,
    layer: options.layer ?? 10,
    props: {
      text: value,
      fieldKey: options.fieldKey,
      manualOverride: false,
      fontFamily: options.fontFamily ?? 'serif',
      fontSizeMm: options.fontSizeMm ?? 3.6,
      color: options.color,
      align: options.align ?? 'center',
      bold: options.bold ?? false,
      italic: options.italic ?? false,
      letterSpacingMm: options.letterSpacingMm ?? 0,
      lineHeight: 1.35,
    },
  };
}

function frame(palette: Palette): TemplateElementDef[] {
  return [
    {
      kind: 'bentuk', xMm: 6, yMm: 6, widthMm: W - 12, heightMm: H - 12, layer: 1,
      props: { shape: 'kotak', fill: 'none', stroke: palette.primary, strokeWidthMm: 0.45 },
    },
    {
      kind: 'bentuk', xMm: 8.2, yMm: 8.2, widthMm: W - 16.4, heightMm: H - 16.4, layer: 1,
      props: { shape: 'kotak', fill: 'none', stroke: palette.secondary, strokeWidthMm: 0.22 },
    },
  ];
}

function ornament(
  kind: OrnamentKind,
  xMm: number,
  yMm: number,
  sizeMm: number,
  color: string,
): TemplateElementDef {
  return {
    kind: 'ornamen', xMm, yMm, widthMm: sizeMm, heightMm: sizeMm, layer: 5,
    props: { ornament: kind, color },
  };
}

function divider(yMm: number, palette: Palette): TemplateElementDef[] {
  return [
    {
      kind: 'bentuk', xMm: 38, yMm, widthMm: 18, heightMm: 0.35, layer: 5,
      props: { shape: 'garis', fill: palette.secondary },
    },
    {
      kind: 'bentuk', xMm: 57.5, yMm: yMm - 1.6, widthMm: 5, heightMm: 5, layer: 5,
      props: { shape: 'belah-ketupat', fill: palette.primary },
    },
    {
      kind: 'bentuk', xMm: 64, yMm, widthMm: 18, heightMm: 0.35, layer: 5,
      props: { shape: 'garis', fill: palette.secondary },
    },
  ];
}

interface CoverSpec {
  kicker: string;
  titleFieldKey: string;
  titlePlaceholder: string;
  dateFieldKey: string;
  datePlaceholder: string;
}

function coverPage(
  palette: Palette,
  ornamentKind: OrnamentKind,
  spec: CoverSpec,
  scriptFont: TextFont = 'script',
): TemplatePageDef {
  return {
    name: 'Sampul',
    backgroundColor: palette.bg,
    elements: [
      ...frame(palette),
      ornament(ornamentKind, 45, 18, 30, palette.primary),
      text(54, 8, spec.kicker, {
        color: palette.secondary, fontSizeMm: 4, letterSpacingMm: 0.8, fontFamily: 'sans',
      }),
      text(66, 30, spec.titlePlaceholder, {
        fieldKey: spec.titleFieldKey, color: palette.primary, fontSizeMm: 11, fontFamily: scriptFont,
      }),
      ...divider(104, palette),
      text(110, 12, spec.datePlaceholder, {
        fieldKey: spec.dateFieldKey, color: palette.text, fontSizeMm: 3.8,
      }),
      text(140, 6, 'Kepada Yth.', { color: palette.text, fontSizeMm: 3.4 }),
      text(146, 6, 'Bapak/Ibu/Saudara/i', { color: palette.text, fontSizeMm: 3.4 }),
      text(153, 8, '[Nama Tamu]', { color: palette.primary, fontSizeMm: 4.4, bold: true }),
      text(163, 6, 'di Tempat', { color: palette.text, fontSizeMm: 3.4 }),
    ],
  };
}

function closingPage(
  palette: Palette,
  ornamentKind: OrnamentKind,
  signFieldKey: string,
  signPlaceholder: string,
  scriptFont: TextFont = 'script',
): TemplatePageDef {
  return {
    name: 'Penutup',
    backgroundColor: palette.bg,
    elements: [
      ...frame(palette),
      ornament(ornamentKind, 50, 16, 20, palette.primary),
      text(44, 44, '[Teks Penutup]', {
        fieldKey: 'teksPenutup', color: palette.text, fontSizeMm: 3.6,
      }),
      ...divider(96, palette),
      text(104, 7, 'Kami yang berbahagia,', { color: palette.text, fontSizeMm: 3.6, italic: true }),
      text(114, 22, signPlaceholder, {
        fieldKey: signFieldKey, color: palette.primary, fontSizeMm: 8.5, fontFamily: scriptFont,
      }),
      text(150, 14, '[Alamat]', {
        fieldKey: 'alamat', color: palette.secondary, fontSizeMm: 3.4,
      }),
    ],
  };
}

function weddingPages(
  palette: Palette,
  ornamentKind: OrnamentKind,
  scriptFont: TextFont = 'script',
): TemplatePageDef[] {
  const isi: TemplatePageDef = {
    name: 'Isi',
    backgroundColor: palette.bg,
    elements: [
      ...frame(palette),
      text(13, 24, '[Teks Pembuka]', {
        fieldKey: 'teksPembuka', color: palette.text, fontSizeMm: 3.4,
      }),
      text(39, 9, '[Nama Lengkap Mempelai Pria]', {
        fieldKey: 'mempelaiPriaLengkap', color: palette.primary, fontSizeMm: 5.6,
        fontFamily: scriptFont,
      }),
      text(49, 8, '[Orang Tua Mempelai Pria]', {
        fieldKey: 'orangTuaMempelaiPria', color: palette.secondary, fontSizeMm: 3.2,
      }),
      text(57, 8, '&', { color: palette.primary, fontSizeMm: 6, fontFamily: scriptFont }),
      text(66, 9, '[Nama Lengkap Mempelai Wanita]', {
        fieldKey: 'mempelaiWanitaLengkap', color: palette.primary, fontSizeMm: 5.6,
        fontFamily: scriptFont,
      }),
      text(76, 8, '[Orang Tua Mempelai Wanita]', {
        fieldKey: 'orangTuaMempelaiWanita', color: palette.secondary, fontSizeMm: 3.2,
      }),
      ...divider(88, palette),
      text(93, 6, 'AKAD NIKAH', {
        color: palette.secondary, fontSizeMm: 3.6, letterSpacingMm: 0.7, fontFamily: 'sans', bold: true,
      }),
      text(99, 11, '[Tanggal Akad]', {
        fieldKey: 'akadTanggal', color: palette.text, fontSizeMm: 3.8, bold: true,
      }),
      text(111, 6, '[Waktu Akad]', { fieldKey: 'akadWaktu', color: palette.text, fontSizeMm: 3.5 }),
      text(117, 8, '[Tempat Akad]', { fieldKey: 'akadTempat', color: palette.text, fontSizeMm: 3.5 }),
      text(128, 6, 'RESEPSI', {
        color: palette.secondary, fontSizeMm: 3.6, letterSpacingMm: 0.7, fontFamily: 'sans', bold: true,
      }),
      text(134, 11, '[Tanggal Resepsi]', {
        fieldKey: 'resepsiTanggal', color: palette.text, fontSizeMm: 3.8, bold: true,
      }),
      text(146, 6, '[Waktu Resepsi]', {
        fieldKey: 'resepsiWaktu', color: palette.text, fontSizeMm: 3.5,
      }),
      text(152, 10, '[Tempat Resepsi]', {
        fieldKey: 'resepsiTempat', color: palette.text, fontSizeMm: 3.5,
      }),
    ],
  };
  return [
    coverPage(palette, ornamentKind, {
      kicker: 'UNDANGAN PERNIKAHAN',
      titleFieldKey: 'namaPasangan',
      titlePlaceholder: '[Nama Pasangan]',
      dateFieldKey: 'resepsiTanggal',
      datePlaceholder: '[Tanggal Resepsi]',
    }, scriptFont),
    isi,
    closingPage(palette, ornamentKind, 'namaPasangan', '[Nama Pasangan]', scriptFont),
  ];
}

function singleEventPages(
  palette: Palette,
  ornamentKind: OrnamentKind,
  spec: {
    kicker: string;
    nameFieldKey: string;
    namePlaceholder: string;
    parentsFieldKey: string;
    parentsPlaceholder: string;
    extraFieldKey?: string;
    scriptFont?: TextFont;
  },
): TemplatePageDef[] {
  const scriptFont = spec.scriptFont ?? 'script';
  const isiElements: TemplateElementDef[] = [
    ...frame(palette),
    ornament(ornamentKind, 50, 14, 20, palette.primary),
    text(40, 26, '[Teks Pembuka]', {
      fieldKey: 'teksPembuka', color: palette.text, fontSizeMm: 3.5,
    }),
    text(70, 14, spec.namePlaceholder, {
      fieldKey: spec.nameFieldKey, color: palette.primary, fontSizeMm: 8, fontFamily: scriptFont,
    }),
    text(86, 8, spec.parentsPlaceholder, {
      fieldKey: spec.parentsFieldKey, color: palette.secondary, fontSizeMm: 3.3,
    }),
  ];
  let y = 98;
  if (spec.extraFieldKey) {
    isiElements.push(
      text(y, 8, '', { fieldKey: spec.extraFieldKey, color: palette.secondary, fontSizeMm: 3.4 }),
    );
    y += 10;
  }
  isiElements.push(
    ...divider(y, palette),
    text(y + 6, 11, '[Tanggal Acara]', {
      fieldKey: 'tanggalAcara', color: palette.text, fontSizeMm: 4, bold: true,
    }),
    text(y + 18, 6, '[Waktu Acara]', {
      fieldKey: 'waktuAcara', color: palette.text, fontSizeMm: 3.6,
    }),
    text(y + 25, 9, '[Tempat Acara]', {
      fieldKey: 'tempatAcara', color: palette.text, fontSizeMm: 3.6,
    }),
    text(y + 35, 12, '[Alamat]', { fieldKey: 'alamat', color: palette.secondary, fontSizeMm: 3.4 }),
  );
  return [
    coverPage(palette, ornamentKind, {
      kicker: spec.kicker,
      titleFieldKey: spec.nameFieldKey,
      titlePlaceholder: spec.namePlaceholder,
      dateFieldKey: 'tanggalAcara',
      datePlaceholder: '[Tanggal Acara]',
    }, scriptFont),
    { name: 'Isi', backgroundColor: palette.bg, elements: isiElements },
    closingPage(palette, ornamentKind, spec.nameFieldKey, spec.namePlaceholder, scriptFont),
  ];
}

function template(
  partial: Omit<TemplateDef, 'baseWidthMm' | 'baseHeightMm'>,
): TemplateDef {
  return { ...partial, baseWidthMm: W, baseHeightMm: H };
}

export const TEMPLATES: TemplateDef[] = [
  template({
    id: 'melati-cokelat',
    name: 'Melati Cokelat',
    eventType: 'pernikahan',
    style: 'floral',
    colorName: 'Cokelat',
    colorHex: '#7c4a2d',
    description: 'Bingkai ganda cokelat dengan ornamen bunga sederhana, sampul nama pasangan.',
    pages: weddingPages(
      { bg: '#fdf9f3', primary: '#7c4a2d', secondary: '#7d6248', text: '#3d2c20' },
      'bunga',
    ),
  }),
  template({
    id: 'kubah-emas',
    name: 'Kubah Emas',
    eventType: 'pernikahan',
    style: 'islami',
    colorName: 'Emas',
    colorHex: '#8a6d1f',
    description: 'Ornamen kubah emas dan hijau tua, cocok dengan tanggal Hijriah.',
    pages: weddingPages(
      { bg: '#fdfaf0', primary: '#8a6d1f', secondary: '#2e5b45', text: '#33301f' },
      'kubah',
      'pinyon-script',
    ),
  }),
  template({
    id: 'songket-marun',
    name: 'Songket Marun',
    eventType: 'pernikahan',
    style: 'adat',
    colorName: 'Marun',
    colorHex: '#7a1f2b',
    description: 'Marun pekat dengan bintang belah ketupat khas tenun, kesan adat.',
    pages: weddingPages(
      { bg: '#fdf5f2', primary: '#7a1f2b', secondary: '#8a6420', text: '#3a2024' },
      'bintang',
      'alex-brush',
    ),
  }),
  template({
    id: 'bintang-biru',
    name: 'Bintang Biru',
    eventType: 'khitanan',
    style: 'islami',
    colorName: 'Biru',
    colorHex: '#1d4e7a',
    description: 'Bintang delapan biru, rapi untuk tasyakuran khitanan.',
    pages: singleEventPages(
      { bg: '#f4f8fc', primary: '#1d4e7a', secondary: '#41698c', text: '#22303c' },
      'bintang',
      {
        kicker: 'UNDANGAN KHITANAN',
        nameFieldKey: 'namaAnak',
        namePlaceholder: '[Nama Anak]',
        parentsFieldKey: 'orangTuaAnak',
        parentsPlaceholder: '[Orang Tua]',
        scriptFont: 'dancing-script',
      },
    ),
  }),
  template({
    id: 'daun-toska',
    name: 'Daun Toska',
    eventType: 'khitanan',
    style: 'modern',
    colorName: 'Toska',
    colorHex: '#0f766e',
    description: 'Daun geometris toska, bersih dan modern.',
    pages: singleEventPages(
      { bg: '#f2faf8', primary: '#0f766e', secondary: '#2f7a70', text: '#1e3330' },
      'daun',
      {
        kicker: 'UNDANGAN KHITANAN',
        nameFieldKey: 'namaAnak',
        namePlaceholder: '[Nama Anak]',
        parentsFieldKey: 'orangTuaAnak',
        parentsPlaceholder: '[Orang Tua]',
        scriptFont: 'parisienne',
      },
    ),
  }),
  template({
    id: 'daun-sage',
    name: 'Daun Sage',
    eventType: 'aqiqah',
    style: 'floral',
    colorName: 'Hijau',
    colorHex: '#5b7553',
    description: 'Daun sage lembut untuk tasyakuran aqiqah, tanggal lahir bisa ditampilkan.',
    pages: singleEventPages(
      { bg: '#f7faf3', primary: '#5b7553', secondary: '#5f7355', text: '#2c3628' },
      'daun',
      {
        kicker: 'UNDANGAN AQIQAH',
        nameFieldKey: 'namaBayi',
        namePlaceholder: '[Nama Bayi]',
        parentsFieldKey: 'orangTuaBayi',
        parentsPlaceholder: '[Orang Tua]',
        scriptFont: 'allura',
        extraFieldKey: 'tanggalLahir',
      },
    ),
  }),
  template({
    id: 'bunga-merah-muda',
    name: 'Bunga Merah Muda',
    eventType: 'aqiqah',
    style: 'minimalis',
    colorName: 'Merah Muda',
    colorHex: '#b0536b',
    description: 'Bunga kecil merah muda di atas krem, sederhana dan manis.',
    pages: singleEventPages(
      { bg: '#fdf6f4', primary: '#b0536b', secondary: '#8f5f42', text: '#3c2a2e' },
      'bunga',
      {
        kicker: 'UNDANGAN AQIQAH',
        nameFieldKey: 'namaBayi',
        namePlaceholder: '[Nama Bayi]',
        parentsFieldKey: 'orangTuaBayi',
        parentsPlaceholder: '[Orang Tua]',
        scriptFont: 'parisienne',
        extraFieldKey: 'tanggalLahir',
      },
    ),
  }),
  template({
    id: 'cincin-abu',
    name: 'Cincin Abu',
    eventType: 'pernikahan',
    style: 'minimalis',
    colorName: 'Abu',
    colorHex: '#3f4448',
    description: 'Dua cincin abu di atas putih bersih, sederhana dan modern.',
    pages: weddingPages(
      { bg: '#fbfbf9', primary: '#3f4448', secondary: '#5f666d', text: '#26292c' },
      'cincin',
      'allura',
    ),
  }),
  template({
    id: 'songket-hijau',
    name: 'Songket Hijau',
    eventType: 'khitanan',
    style: 'adat',
    colorName: 'Hijau',
    colorHex: '#31572c',
    description: 'Bintang belah ketupat hijau dan emas, kesan adat yang rapi.',
    pages: singleEventPages(
      { bg: '#f6f8f1', primary: '#31572c', secondary: '#7a5a1e', text: '#26301f' },
      'bintang',
      {
        kicker: 'UNDANGAN KHITANAN',
        nameFieldKey: 'namaAnak',
        namePlaceholder: '[Nama Anak]',
        parentsFieldKey: 'orangTuaAnak',
        parentsPlaceholder: '[Orang Tua]',
        scriptFont: 'alex-brush',
      },
    ),
  }),
  template({
    id: 'bunga-kuning',
    name: 'Bunga Kuning',
    eventType: 'khitanan',
    style: 'floral',
    colorName: 'Kuning',
    colorHex: '#96690f',
    description: 'Bunga kuning keemasan dengan daun hijau, cerah untuk tasyakuran.',
    pages: singleEventPages(
      { bg: '#fdfaf0', primary: '#96690f', secondary: '#4f6b45', text: '#38301c' },
      'bunga',
      {
        kicker: 'UNDANGAN KHITANAN',
        nameFieldKey: 'namaAnak',
        namePlaceholder: '[Nama Anak]',
        parentsFieldKey: 'orangTuaAnak',
        parentsPlaceholder: '[Orang Tua]',
        scriptFont: 'dancing-script',
      },
    ),
  }),
  template({
    id: 'kubah-biru',
    name: 'Kubah Biru',
    eventType: 'aqiqah',
    style: 'islami',
    colorName: 'Biru',
    colorHex: '#24507a',
    description: 'Ornamen kubah biru dan emas, tenang untuk tasyakuran aqiqah.',
    pages: singleEventPages(
      { bg: '#f3f7fb', primary: '#24507a', secondary: '#7a5a1e', text: '#22303c' },
      'kubah',
      {
        kicker: 'UNDANGAN AQIQAH',
        nameFieldKey: 'namaBayi',
        namePlaceholder: '[Nama Bayi]',
        parentsFieldKey: 'orangTuaBayi',
        parentsPlaceholder: '[Orang Tua]',
        scriptFont: 'pinyon-script',
        extraFieldKey: 'tanggalLahir',
      },
    ),
  }),
  template({
    id: 'sudut-terakota',
    name: 'Sudut Terakota',
    eventType: 'aqiqah',
    style: 'modern',
    colorName: 'Terakota',
    colorHex: '#9a4a2f',
    description: 'Ornamen sudut terakota di atas krem, hangat dan modern.',
    pages: singleEventPages(
      { bg: '#fdf6f1', primary: '#9a4a2f', secondary: '#4f6b45', text: '#3a2a22' },
      'sudut',
      {
        kicker: 'UNDANGAN AQIQAH',
        nameFieldKey: 'namaBayi',
        namePlaceholder: '[Nama Bayi]',
        parentsFieldKey: 'orangTuaBayi',
        parentsPlaceholder: '[Orang Tua]',
        scriptFont: 'dancing-script',
        extraFieldKey: 'tanggalLahir',
      },
    ),
  }),

];

export function findTemplate(id: string): TemplateDef | null {
  return TEMPLATES.find((item) => item.id === id) ?? null;
}

export interface TemplateFilter {
  /** 'semua' atau jenis acara tertentu. */
  eventType: EventType | 'semua';
  style: string;
  colorName: string;
}

export function filterTemplates(filter: TemplateFilter): TemplateDef[] {
  return TEMPLATES.filter((item) => {
    if (filter.eventType !== 'semua' && item.eventType !== filter.eventType) return false;
    if (filter.style !== 'semua' && item.style !== filter.style) return false;
    if (filter.colorName !== 'semua' && item.colorName !== filter.colorName) return false;
    return true;
  });
}

export function templateColorNames(): string[] {
  return [...new Set(TEMPLATES.map((item) => item.colorName))].sort((a, b) =>
    a.localeCompare(b, 'id'),
  );
}
