import {
  formatTanggalIndonesia,
  formatWaktu,
  normalizeEventData,
  type AqiqahData,
  type EventData,
  type KhitananData,
  type WeddingData,
} from './eventData';
import type {
  EventType,
  PageElement,
  PaperSize,
  Project,
  ProjectAsset,
  ProjectPage,
} from './project';
import type { ElementProps } from './template';
import { hasDangerousKeys } from './safety';

/**
 * Undangan digital (Tahap 6).
 *
 * Keputusan pemilik 2027-01-01: galeri foto, amplop digital, dan musik
 * semuanya masuk. Desain/label tetap tanpa login; login Supabase hanya
 * untuk menerbitkan. Terbit adalah salinan (snapshot) — mengubah proyek
 * lokal sesudah terbit tidak mengubah halaman publik sampai diterbitkan
 * ulang.
 */

export interface DigitalSections {
  gallery: boolean;
  envelope: boolean;
  music: boolean;
  rsvp: boolean;
  wishes: boolean;
}

export interface EnvelopeAccount {
  id: string;
  /** Contoh: "Bank BRI", "DANA", "OVO". */
  provider: string;
  accountName: string;
  accountNumber: string;
}

export interface DigitalSettings {
  sections: DigitalSections;
  /** Alamat tautan pilihan pengguna, mis. "andi-sari". */
  slug: string;
  /** Id aset foto galeri (tabel assets, kind "galeri"). Urutan = urutan tampil. */
  galleryAssetIds: string[];
  envelopeAccounts: EnvelopeAccount[];
  /** Id aset gambar QRIS (kind "qris"), null bila belum diunggah. */
  qrisAssetId: string | null;
  /** Id aset musik unggahan pengguna (kind "musik"), null bila belum ada. */
  musicAssetId: string | null;
  musicTitle: string;
}

export interface DigitalSettingsRow {
  id: string;
  projectId: string;
  settings: DigitalSettings;
}

export type Attendance = 'hadir' | 'tidak' | 'ragu';

export interface DigitalResponse {
  id: string;
  projectId: string;
  kind: 'rsvp' | 'ucapan';
  name: string;
  attendance: Attendance | null;
  guestCount: number;
  message: string;
  /** True untuk contoh pratinjau lokal yang belum terkirim ke server. */
  localOnly: boolean;
  createdAt: string;
}

export function defaultDigitalSettings(slug = ''): DigitalSettings {
  return {
    sections: { gallery: true, envelope: true, music: true, rsvp: true, wishes: true },
    slug,
    galleryAssetIds: [],
    envelopeAccounts: [],
    qrisAssetId: null,
    musicAssetId: null,
    musicTitle: '',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

/** Gabungkan pengaturan tersimpan dengan bawaan agar field baru tidak kosong. */
export function normalizeDigitalSettings(
  stored: unknown,
  fallbackSlug = '',
): DigitalSettings {
  const defaults = defaultDigitalSettings(fallbackSlug);
  if (!isRecord(stored)) return defaults;
  const sections = isRecord(stored.sections) ? stored.sections : {};
  const accounts = Array.isArray(stored.envelopeAccounts)
    ? stored.envelopeAccounts
        .filter(isRecord)
        .map((account, index) => ({
          id: typeof account.id === 'string' && account.id ? account.id : `rekening-${index + 1}`,
          provider: typeof account.provider === 'string' ? account.provider : '',
          accountName: typeof account.accountName === 'string' ? account.accountName : '',
          accountNumber:
            typeof account.accountNumber === 'string' ? account.accountNumber : '',
        }))
    : [];
  return {
    sections: {
      gallery: typeof sections.gallery === 'boolean' ? sections.gallery : true,
      envelope: typeof sections.envelope === 'boolean' ? sections.envelope : true,
      music: typeof sections.music === 'boolean' ? sections.music : true,
      rsvp: typeof sections.rsvp === 'boolean' ? sections.rsvp : true,
      wishes: typeof sections.wishes === 'boolean' ? sections.wishes : true,
    },
    slug: typeof stored.slug === 'string' ? stored.slug : fallbackSlug,
    galleryAssetIds: stringArray(stored.galleryAssetIds),
    envelopeAccounts: accounts,
    qrisAssetId: typeof stored.qrisAssetId === 'string' ? stored.qrisAssetId : null,
    musicAssetId: typeof stored.musicAssetId === 'string' ? stored.musicAssetId : null,
    musicTitle: typeof stored.musicTitle === 'string' ? stored.musicTitle : '',
  };
}

/* ---------------- Slug dan tautan ---------------- */

const RESERVED_SLUGS = new Set([
  'admin', 'api', 'login', 'masuk', 'daftar', 'proyek', 'u', 'pengaturan',
  'cetakundang', 'www', 'app', 'auth', 'supabase',
]);

/** "Andi & Sari 2027!" -> "andi-sari-2027". */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

/** Null bila slug boleh dipakai; selain itu pesan sederhana untuk pengguna. */
export function validateSlug(slug: string): string | null {
  const value = slug.trim();
  if (!value) return 'Alamat tautan (slug) wajib diisi, contoh: andi-sari.';
  if (value.length < 3) return 'Alamat tautan minimal 3 huruf/angka.';
  if (value.length > 60) return 'Alamat tautan maksimal 60 huruf/angka.';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
    return 'Alamat tautan hanya boleh huruf kecil, angka, dan tanda hubung di tengah, contoh: andi-sari.';
  }
  if (RESERVED_SLUGS.has(value)) return 'Alamat tautan itu sudah dipakai sistem, pilih yang lain.';
  return null;
}

export function isValidSlug(slug: string): boolean {
  return validateSlug(slug) === null;
}

/** Tautan publik undangan, dengan nama tamu bila diberikan. */
export function guestInvitationLink(origin: string, slug: string, guestName?: string): string {
  const base = `${origin.replace(/\/+$/, '')}/u/${encodeURIComponent(slug.trim())}`;
  const name = guestName?.trim();
  return name ? `${base}?to=${encodeURIComponent(name)}` : base;
}

/** Tautan kirim WhatsApp berisi teks undangan + tautan per tamu. */
export function whatsappShareLink(link: string, title: string, guestName?: string): string {
  const greeting = guestName?.trim()
    ? `Assalamu’alaikum, ${guestName.trim()}.\n\n`
    : 'Assalamu’alaikum.\n\n';
  const text =
    `${greeting}Dengan hormat, kami mengundang Bapak/Ibu/Saudara/i untuk hadir di acara ${title}. ` +
    `Undangan digital kami dapat dibuka di tautan berikut:\n${link}\n\nTerima kasih.`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/* ---------------- Ringkasan acara ---------------- */

export interface EventSession {
  label: string;
  date: string;
  dateLabel: string;
  time: string;
  timeLabel: string;
  place: string;
}

export interface EventPerson {
  name: string;
  detail: string;
}

export interface EventSummary {
  title: string;
  headlineNames: string;
  /** Kartu mempelai/anak pada undangan digital. */
  people: EventPerson[];
  openingText: string;
  closingText: string;
  sessions: EventSession[];
  /** Sesi utama untuk hitung mundur dan simpan tanggal (resepsi / acara). */
  mainSession: EventSession | null;
  address: string;
  mapLink: string;
  timeZone: string;
}

function session(
  label: string,
  date: string,
  time: string,
  place: string,
  timeZone: string,
): EventSession {
  return {
    label,
    date,
    dateLabel: formatTanggalIndonesia(date),
    time,
    timeLabel: formatWaktu(time, timeZone),
    place: place.trim(),
  };
}

export function summarizeEvent(eventType: EventType, rawData: EventData): EventSummary {
  const data = normalizeEventData(eventType, rawData as unknown as Record<string, unknown>);
  if (eventType === 'pernikahan') {
    const d = data as WeddingData;
    const names =
      d.groomNickname.trim() && d.brideNickname.trim()
        ? `${d.groomNickname.trim()} & ${d.brideNickname.trim()}`
        : d.groomFullName.trim() || d.brideFullName.trim() || 'Undangan Pernikahan';
    const sessions = [
      session('Akad Nikah', d.akadDate, d.akadTime, d.akadPlace, d.timeZone),
      session('Resepsi', d.resepsiDate, d.resepsiTime, d.resepsiPlace, d.timeZone),
    ].filter((item) => item.date || item.place);
    return {
      title: names === 'Undangan Pernikahan' ? names : `Pernikahan ${names}`,
      headlineNames: names,
      people: [
        {
          name: d.groomFullName.trim() || d.groomNickname.trim(),
          detail: [d.groomFather.trim(), d.groomMother.trim()].filter(Boolean).length
            ? `Putra dari ${[d.groomFather.trim(), d.groomMother.trim()].filter(Boolean).join(' & ')}`
            : '',
        },
        {
          name: d.brideFullName.trim() || d.brideNickname.trim(),
          detail: [d.brideFather.trim(), d.brideMother.trim()].filter(Boolean).length
            ? `Putri dari ${[d.brideFather.trim(), d.brideMother.trim()].filter(Boolean).join(' & ')}`
            : '',
        },
      ].filter((person) => person.name),
      openingText: d.openingText,
      closingText: d.closingText,
      sessions,
      mainSession: sessions.find((item) => item.label === 'Resepsi' && item.date) ??
        sessions.find((item) => item.date) ?? null,
      address: d.address.trim(),
      mapLink: d.mapLink.trim(),
      timeZone: d.timeZone,
    };
  }
  if (eventType === 'khitanan') {
    const d = data as KhitananData;
    const names = d.childName.trim() || 'Undangan Khitanan';
    const sessions = [
      session('Tasyakuran Khitanan', d.eventDate, d.eventTime, d.eventPlace, d.timeZone),
    ].filter((item) => item.date || item.place);
    return {
      title: names === 'Undangan Khitanan' ? names : `Khitanan ${names}`,
      headlineNames: names,
      people: d.childName.trim()
        ? [{
            name: d.childName.trim(),
            detail: [d.fatherName.trim(), d.motherName.trim()].filter(Boolean).length
              ? `Putra dari ${[d.fatherName.trim(), d.motherName.trim()].filter(Boolean).join(' & ')}`
              : '',
          }]
        : [],
      openingText: d.openingText,
      closingText: d.closingText,
      sessions,
      mainSession: sessions.find((item) => item.date) ?? null,
      address: d.address.trim(),
      mapLink: d.mapLink.trim(),
      timeZone: d.timeZone,
    };
  }
  const d = data as AqiqahData;
  const names = d.babyName.trim() || 'Undangan Aqiqah';
  const sessions = [
    session('Tasyakuran Aqiqah', d.eventDate, d.eventTime, d.eventPlace, d.timeZone),
  ].filter((item) => item.date || item.place);
  return {
    title: names === 'Undangan Aqiqah' ? names : `Aqiqah ${names}`,
    headlineNames: names,
    people: d.babyName.trim()
      ? [{
          name: d.babyName.trim(),
          detail: [d.fatherName.trim(), d.motherName.trim()].filter(Boolean).length
            ? `Anak dari ${[d.fatherName.trim(), d.motherName.trim()].filter(Boolean).join(' & ')}`
            : '',
        }]
      : [],
    openingText: d.openingText,
    closingText: d.closingText,
    sessions,
    mainSession: sessions.find((item) => item.date) ?? null,
    address: d.address.trim(),
    mapLink: d.mapLink.trim(),
    timeZone: d.timeZone,
  };
}

const TIME_ZONE_OFFSET_HOURS: Record<string, number> = { WIB: 7, WITA: 8, WIT: 9 };

/** Tanggal+waktu acara sebagai Date UTC, memakai zona waktu formulir. */
export function eventDateTime(
  date: string,
  time: string,
  timeZone: string,
): Date | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!dateMatch) return null;
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time || '08:00');
  const hour = timeMatch ? Number(timeMatch[1]) : 8;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;
  const offset = TIME_ZONE_OFFSET_HOURS[timeZone] ?? 8;
  const result = new Date(
    Date.UTC(Number(dateMatch[1]), Number(dateMatch[2]) - 1, Number(dateMatch[3]), hour - offset, minute),
  );
  return Number.isNaN(result.getTime()) ? null : result;
}

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** True bila acara sudah lewat / sedang berlangsung. */
  finished: boolean;
}

export function countdownParts(target: Date | null, now: Date): CountdownParts {
  if (!target) return { days: 0, hours: 0, minutes: 0, seconds: 0, finished: true };
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, finished: true };
  const totalSeconds = Math.floor(diffMs / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    finished: false,
  };
}

/* ---------------- Simpan tanggal (.ics) ---------------- */

function icsEscape(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function icsDateTime(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Isi file .ics untuk tombol "Simpan Tanggal" (durasi bawaan 2 jam). */
export function buildIcs(input: {
  slug: string;
  title: string;
  start: Date;
  location: string;
  description: string;
  now?: Date;
}): string {
  const end = new Date(input.start.getTime() + 2 * 60 * 60 * 1000);
  const safeUidSlug = icsEscape((input.slug || 'undangan').replace(/[^a-zA-Z0-9_-]/g, '-'));
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CetakUndang//Undangan Digital//ID',
    'BEGIN:VEVENT',
    `UID:${safeUidSlug || 'undangan'}@cetakundang`,
    `DTSTAMP:${icsDateTime(input.now ?? new Date())}`,
    `DTSTART:${icsDateTime(input.start)}`,
    `DTEND:${icsDateTime(end)}`,
    `SUMMARY:${icsEscape(input.title)}`,
    `LOCATION:${icsEscape(input.location)}`,
    `DESCRIPTION:${icsEscape(input.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

/* ---------------- Validasi RSVP / ucapan / amplop ---------------- */

export interface RsvpInput {
  name: string;
  attendance: Attendance;
  guestCount: number;
  message: string;
}

const LINK_PATTERN =
  /(https?:\/\/|www\.|\b(?:bit\.ly|tinyurl\.com|t\.me|wa\.me|s\.id|cutt\.ly|shorturl\.at)\/)/i;

function validateNameAndMessage(name: string, message: string, messageLabel: string): string | null {
  if (name.trim().length < 2) return 'Nama wajib diisi (minimal 2 huruf).';
  if (name.trim().length > 80) return 'Nama terlalu panjang (maksimal 80 huruf).';
  if (message.length > 500) return `${messageLabel} terlalu panjang (maksimal 500 huruf).`;
  if (LINK_PATTERN.test(name) || LINK_PATTERN.test(message)) {
    return 'Tautan tidak boleh dimasukkan, untuk mencegah spam.';
  }
  return null;
}

export function validateRsvp(input: RsvpInput): string | null {
  const base = validateNameAndMessage(input.name, input.message, 'Pesan');
  if (base) return base;
  if (!['hadir', 'tidak', 'ragu'].includes(input.attendance)) {
    return 'Pilih kehadiran: hadir, tidak hadir, atau masih ragu.';
  }
  if (input.attendance !== 'tidak') {
    if (!Number.isInteger(input.guestCount) || input.guestCount < 1 || input.guestCount > 10) {
      return 'Jumlah orang yang datang antara 1 sampai 10.';
    }
  }
  return null;
}

export function validateWish(name: string, message: string): string | null {
  const base = validateNameAndMessage(name, message, 'Ucapan');
  if (base) return base;
  if (!message.trim()) return 'Ucapan wajib diisi.';
  return null;
}

export function attendanceLabel(attendance: Attendance | null): string {
  if (attendance === 'hadir') return 'Hadir';
  if (attendance === 'tidak') return 'Tidak hadir';
  if (attendance === 'ragu') return 'Masih ragu';
  return '-';
}

/** Nomor yang disalin tombol amplop: persis isian, tanpa spasi pinggir. */
export function envelopeCopyText(account: EnvelopeAccount): string {
  return account.accountNumber.trim();
}

export function validateEnvelopeAccount(account: EnvelopeAccount): string | null {
  if (!account.provider.trim()) return 'Nama bank/e-wallet wajib diisi.';
  if (!account.accountName.trim()) return 'Nama pemilik rekening wajib diisi.';
  if (account.accountNumber.replace(/[\s-]/g, '').length < 4) {
    return 'Nomor rekening/e-wallet wajib diisi dengan benar.';
  }
  return null;
}

/* ---------------- Salinan terbit (snapshot) ---------------- */

export interface PublishedPage {
  id: string;
  order: number;
  name: string;
  backgroundColor: string;
  elements: PageElement[];
}

export interface PublishedSnapshot {
  version: 1;
  projectId: string;
  slug: string;
  projectName: string;
  eventType: EventType;
  paper: PaperSize;
  theme: { primaryColor: string; fontFamily: string };
  eventData: EventData;
  pages: PublishedPage[];
  /** Id aset desain -> alamat gambar (data URL lokal / URL storage terbit). */
  assetUrls: Record<string, string>;
  sections: DigitalSections;
  galleryImages: { id: string; url: string; alt: string }[];
  envelopeAccounts: EnvelopeAccount[];
  qrisImageUrl: string | null;
  music: { url: string; title: string } | null;
  publishedAt: string;
}

/**
 * Buat salinan terbit dari proyek lokal. Hasilnya salinan dalam (deep copy):
 * mengubah proyek lokal sesudahnya tidak mengubah salinan ini.
 * `assetUrlById` memetakan id aset ke alamat tampil; aset tanpa alamat
 * (mis. belum terunggah) tidak disertakan.
 */
export function buildPublishedSnapshot(input: {
  project: Project;
  pages: ProjectPage[];
  elementsByPage: Map<string, PageElement[]>;
  settings: DigitalSettings;
  assetUrlById: Map<string, string>;
  assets: ProjectAsset[];
  publishedAt?: Date;
}): PublishedSnapshot {
  const { project, settings } = input;
  const slug = settings.slug.trim() || project.publish.slug || '';
  const assetById = new Map(input.assets.map((asset) => [asset.id, asset]));

  const pages: PublishedPage[] = [...input.pages]
    .sort((a, b) => a.order - b.order)
    .map((page) => ({
      id: page.id,
      order: page.order,
      name: page.name,
      backgroundColor: page.backgroundColor ?? '#ffffff',
      elements: structuredClone(input.elementsByPage.get(page.id) ?? []),
    }));

  const assetUrls: Record<string, string> = {};
  for (const page of pages) {
    for (const element of page.elements) {
      const props = element.props as ElementProps;
      if (props.assetId) {
        const url = input.assetUrlById.get(props.assetId);
        if (url) assetUrls[props.assetId] = url;
      }
    }
  }

  const galleryImages = settings.sections.gallery
    ? settings.galleryAssetIds
        .map((id) => {
          const url = input.assetUrlById.get(id);
          if (!url) return null;
          return { id, url, alt: assetById.get(id)?.originalFileName || 'Foto galeri' };
        })
        .filter((item): item is { id: string; url: string; alt: string } => item !== null)
    : [];

  const qrisImageUrl =
    settings.sections.envelope && settings.qrisAssetId
      ? (input.assetUrlById.get(settings.qrisAssetId) ?? null)
      : null;
  const musicUrl =
    settings.sections.music && settings.musicAssetId
      ? input.assetUrlById.get(settings.musicAssetId)
      : undefined;

  return structuredClone({
    version: 1,
    projectId: project.id,
    slug,
    projectName: project.name,
    eventType: project.eventType,
    paper: { ...project.paper },
    theme: { ...project.theme },
    eventData: normalizeEventData(project.eventType, project.eventData),
    pages,
    assetUrls,
    sections: { ...settings.sections },
    galleryImages,
    envelopeAccounts: settings.sections.envelope
      ? settings.envelopeAccounts.filter((account) => !validateEnvelopeAccount(account))
      : [],
    qrisImageUrl,
    music: musicUrl ? { url: musicUrl, title: settings.musicTitle.trim() } : null,
    publishedAt: (input.publishedAt ?? new Date()).toISOString(),
  });
}

/** Bagian yang benar-benar tampil di halaman tamu (aktif + ada isinya). */
export function visibleSections(snapshot: PublishedSnapshot): {
  gallery: boolean;
  envelope: boolean;
  music: boolean;
  rsvp: boolean;
  wishes: boolean;
} {
  return {
    gallery: snapshot.sections.gallery && snapshot.galleryImages.length > 0,
    envelope:
      snapshot.sections.envelope &&
      (snapshot.envelopeAccounts.length > 0 || Boolean(snapshot.qrisImageUrl)),
    music: snapshot.sections.music && Boolean(snapshot.music?.url),
    rsvp: snapshot.sections.rsvp,
    wishes: snapshot.sections.wishes,
  };
}

/** Hapus identitas proyek internal dari snapshot sebelum dikirim ke tabel publik. */
export function sanitizeSnapshotForPublish(snapshot: PublishedSnapshot): PublishedSnapshot {
  return {
    ...structuredClone(snapshot),
    projectId: '',
  };
}

/** Validasi struktur dasar snapshot publik yang diterima dari server sebelum dirender. */
export function isValidPublishedSnapshot(value: unknown): value is PublishedSnapshot {
  if (!isRecord(value)) return false;
  if (hasDangerousKeys(value)) return false;
  if (value.version !== 1) return false;
  if (typeof value.slug !== 'string' || typeof value.projectName !== 'string') return false;
  if (!['pernikahan', 'khitanan', 'aqiqah'].includes(String(value.eventType))) return false;
  if (!isRecord(value.paper) || typeof value.paper.widthMm !== 'number' || typeof value.paper.heightMm !== 'number') {
    return false;
  }
  if (!isRecord(value.theme) || typeof value.theme.primaryColor !== 'string') return false;
  if (!isRecord(value.eventData)) return false;
  if (!isRecord(value.sections)) return false;
  if (!isRecord(value.assetUrls)) return false;
  if (!Array.isArray(value.pages) || !Array.isArray(value.galleryImages) || !Array.isArray(value.envelopeAccounts)) {
    return false;
  }
  return value.pages.every(
    (page) => isRecord(page) && typeof page.id === 'string' && Array.isArray(page.elements),
  );
}

/** Aset lokal yang perlu diunggah saat menerbitkan (desain + digital aktif). */
export function assetsToPublish(input: {
  pages: ProjectPage[];
  elementsByPage: Map<string, PageElement[]>;
  settings: DigitalSettings;
  assets: ProjectAsset[];
}): ProjectAsset[] {
  const wanted = new Set<string>();
  for (const page of input.pages) {
    for (const element of input.elementsByPage.get(page.id) ?? []) {
      const props = element.props as ElementProps;
      if (props.assetId) wanted.add(props.assetId);
    }
  }
  if (input.settings.sections.gallery) {
    for (const id of input.settings.galleryAssetIds) wanted.add(id);
  }
  if (input.settings.sections.envelope && input.settings.qrisAssetId) {
    wanted.add(input.settings.qrisAssetId);
  }
  if (input.settings.sections.music && input.settings.musicAssetId) {
    wanted.add(input.settings.musicAssetId);
  }
  return input.assets.filter((asset) => wanted.has(asset.id));
}
