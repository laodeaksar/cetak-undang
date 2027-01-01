import type { EventType } from './project';

/**
 * Data acara per jenis, disimpan di project.eventData.
 * Semua isian teks; tanggal format ISO "YYYY-MM-DD", waktu "HH:mm".
 */
export interface WeddingData {
  groomNickname: string;
  groomFullName: string;
  groomFather: string;
  groomMother: string;
  brideNickname: string;
  brideFullName: string;
  brideFather: string;
  brideMother: string;
  akadDate: string;
  akadTime: string;
  akadPlace: string;
  resepsiDate: string;
  resepsiTime: string;
  resepsiPlace: string;
  address: string;
  mapLink: string;
  timeZone: string;
  showHijriah: boolean;
  openingText: string;
  closingText: string;
}

export interface KhitananData {
  childName: string;
  fatherName: string;
  motherName: string;
  eventDate: string;
  eventTime: string;
  eventPlace: string;
  address: string;
  mapLink: string;
  timeZone: string;
  showHijriah: boolean;
  openingText: string;
  closingText: string;
}

export interface AqiqahData {
  babyName: string;
  fatherName: string;
  motherName: string;
  birthDate: string;
  showBirthDate: boolean;
  eventDate: string;
  eventTime: string;
  eventPlace: string;
  address: string;
  mapLink: string;
  timeZone: string;
  showHijriah: boolean;
  openingText: string;
  closingText: string;
}

export type EventData = WeddingData | KhitananData | AqiqahData;

export const TIME_ZONES = ['WIB', 'WITA', 'WIT'] as const;

const OPENING_WEDDING =
  'Assalamu’alaikum warahmatullahi wabarakatuh.\nDengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami:';
const CLOSING_WEDDING =
  'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu kepada kedua mempelai.\nWassalamu’alaikum warahmatullahi wabarakatuh.';
const OPENING_KHITANAN =
  'Assalamu’alaikum warahmatullahi wabarakatuh.\nDengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan tasyakuran khitanan putra kami:';
const CLOSING_KHITANAN =
  'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.\nWassalamu’alaikum warahmatullahi wabarakatuh.';
const OPENING_AQIQAH =
  'Assalamu’alaikum warahmatullahi wabarakatuh.\nDengan memohon rahmat dan ridha Allah SWT, kami bermaksud menyelenggarakan tasyakuran aqiqah putra/putri kami:';
const CLOSING_AQIQAH =
  'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.\nWassalamu’alaikum warahmatullahi wabarakatuh.';

export function defaultEventData(eventType: EventType): EventData {
  if (eventType === 'pernikahan') {
    return {
      groomNickname: '',
      groomFullName: '',
      groomFather: '',
      groomMother: '',
      brideNickname: '',
      brideFullName: '',
      brideFather: '',
      brideMother: '',
      akadDate: '',
      akadTime: '',
      akadPlace: '',
      resepsiDate: '',
      resepsiTime: '',
      resepsiPlace: '',
      address: '',
      mapLink: '',
      timeZone: 'WITA',
      showHijriah: false,
      openingText: OPENING_WEDDING,
      closingText: CLOSING_WEDDING,
    } satisfies WeddingData;
  }
  if (eventType === 'khitanan') {
    return {
      childName: '',
      fatherName: '',
      motherName: '',
      eventDate: '',
      eventTime: '',
      eventPlace: '',
      address: '',
      mapLink: '',
      timeZone: 'WITA',
      showHijriah: false,
      openingText: OPENING_KHITANAN,
      closingText: CLOSING_KHITANAN,
    } satisfies KhitananData;
  }
  return {
    babyName: '',
    fatherName: '',
    motherName: '',
    birthDate: '',
    showBirthDate: true,
    eventDate: '',
    eventTime: '',
    eventPlace: '',
    address: '',
    mapLink: '',
    timeZone: 'WITA',
    showHijriah: false,
    openingText: OPENING_AQIQAH,
    closingText: CLOSING_AQIQAH,
  } satisfies AqiqahData;
}

/** Gabungkan data tersimpan dengan bawaan agar field baru tidak kosong/undefined. */
export function normalizeEventData(
  eventType: EventType,
  stored: Record<string, unknown> | null | undefined,
): EventData {
  const defaults = defaultEventData(eventType) as unknown as Record<string, unknown>;
  const result: Record<string, unknown> = { ...defaults };
  if (stored) {
    for (const key of Object.keys(defaults)) {
      const value = stored[key];
      if (typeof value === typeof defaults[key]) result[key] = value;
    }
  }
  return result as unknown as EventData;
}

/** "2027-02-14" -> "Minggu, 14 Februari 2027". Kosong/tidak valid -> "". */
export function formatTanggalIndonesia(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return '';
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * Tanggal Hijriah dari kalender Islam bawaan browser (Intl).
 * Hasil bisa berbeda satu hari antar browser/perangkat; tampilkan sebagai pelengkap.
 */
export function formatTanggalHijriah(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return '';
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('id-ID-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return '';
  }
}

/** "08:00" + "WITA" -> "Pukul 08.00 WITA". */
export function formatWaktu(time: string, timeZone: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return '';
  return `Pukul ${match[1]}.${match[2]} ${timeZone}`.trim();
}

function tanggalLengkap(isoDate: string, showHijriah: boolean): string {
  const utama = formatTanggalIndonesia(isoDate);
  if (!utama) return '';
  if (!showHijriah) return utama;
  const hijriah = formatTanggalHijriah(isoDate);
  return hijriah ? `${utama}\n${hijriah}` : utama;
}

function orangTua(father: string, mother: string): string {
  const parts = [father.trim(), mother.trim()].filter(Boolean);
  return parts.length ? `Putra/Putri dari ${parts.join(' & ')}` : '';
}

/**
 * Nilai teks untuk kunci field isian otomatis pada elemen template.
 * Kunci tidak dikenal -> null. Field belum diisi -> teks penanda kurung siku.
 */
export function resolveFieldValue(
  eventType: EventType,
  data: EventData,
  fieldKey: string,
): string | null {
  const placeholder = (label: string, value: string) => value.trim() || `[${label}]`;
  if (eventType === 'pernikahan') {
    const d = data as WeddingData;
    const pasangan =
      d.groomNickname.trim() && d.brideNickname.trim()
        ? `${d.groomNickname.trim()} & ${d.brideNickname.trim()}`
        : '';
    const values: Record<string, string> = {
      namaPasangan: placeholder('Nama Pasangan', pasangan),
      mempelaiPriaPanggilan: placeholder('Nama Mempelai Pria', d.groomNickname),
      mempelaiPriaLengkap: placeholder('Nama Lengkap Mempelai Pria', d.groomFullName),
      orangTuaMempelaiPria: placeholder('Orang Tua Mempelai Pria', orangTua(d.groomFather, d.groomMother)),
      mempelaiWanitaPanggilan: placeholder('Nama Mempelai Wanita', d.brideNickname),
      mempelaiWanitaLengkap: placeholder('Nama Lengkap Mempelai Wanita', d.brideFullName),
      orangTuaMempelaiWanita: placeholder('Orang Tua Mempelai Wanita', orangTua(d.brideFather, d.brideMother)),
      akadTanggal: placeholder('Tanggal Akad', tanggalLengkap(d.akadDate, d.showHijriah)),
      akadWaktu: placeholder('Waktu Akad', formatWaktu(d.akadTime, d.timeZone)),
      akadTempat: placeholder('Tempat Akad', d.akadPlace),
      resepsiTanggal: placeholder('Tanggal Resepsi', tanggalLengkap(d.resepsiDate, d.showHijriah)),
      resepsiWaktu: placeholder('Waktu Resepsi', formatWaktu(d.resepsiTime, d.timeZone)),
      resepsiTempat: placeholder('Tempat Resepsi', d.resepsiPlace),
      alamat: placeholder('Alamat', d.address),
      teksPembuka: d.openingText,
      teksPenutup: d.closingText,
    };
    return values[fieldKey] ?? null;
  }
  if (eventType === 'khitanan') {
    const d = data as KhitananData;
    const values: Record<string, string> = {
      namaAnak: placeholder('Nama Anak', d.childName),
      orangTuaAnak: placeholder('Orang Tua', orangTua(d.fatherName, d.motherName)),
      tanggalAcara: placeholder('Tanggal Acara', tanggalLengkap(d.eventDate, d.showHijriah)),
      waktuAcara: placeholder('Waktu Acara', formatWaktu(d.eventTime, d.timeZone)),
      tempatAcara: placeholder('Tempat Acara', d.eventPlace),
      alamat: placeholder('Alamat', d.address),
      teksPembuka: d.openingText,
      teksPenutup: d.closingText,
    };
    return values[fieldKey] ?? null;
  }
  const d = data as AqiqahData;
  const values: Record<string, string> = {
    namaBayi: placeholder('Nama Bayi', d.babyName),
    orangTuaBayi: placeholder('Orang Tua', orangTua(d.fatherName, d.motherName)),
    tanggalLahir:
      d.showBirthDate && d.birthDate
        ? `Lahir ${tanggalLengkap(d.birthDate, d.showHijriah)}`
        : '',
    tanggalAcara: placeholder('Tanggal Acara', tanggalLengkap(d.eventDate, d.showHijriah)),
    waktuAcara: placeholder('Waktu Acara', formatWaktu(d.eventTime, d.timeZone)),
    tempatAcara: placeholder('Tempat Acara', d.eventPlace),
    alamat: placeholder('Alamat', d.address),
    teksPembuka: d.openingText,
    teksPenutup: d.closingText,
  };
  return values[fieldKey] ?? null;
}

/** Semua kunci field isian otomatis per jenis acara (untuk uji dan editor kelak). */
export function fieldKeysFor(eventType: EventType): string[] {
  const data = defaultEventData(eventType);
  const candidates = [
    'namaPasangan', 'mempelaiPriaPanggilan', 'mempelaiPriaLengkap', 'orangTuaMempelaiPria',
    'mempelaiWanitaPanggilan', 'mempelaiWanitaLengkap', 'orangTuaMempelaiWanita',
    'akadTanggal', 'akadWaktu', 'akadTempat', 'resepsiTanggal', 'resepsiWaktu', 'resepsiTempat',
    'namaAnak', 'orangTuaAnak', 'namaBayi', 'orangTuaBayi', 'tanggalLahir',
    'tanggalAcara', 'waktuAcara', 'tempatAcara', 'alamat', 'teksPembuka', 'teksPenutup',
  ];
  return candidates.filter((key) => resolveFieldValue(eventType, data, key) !== null);
}
