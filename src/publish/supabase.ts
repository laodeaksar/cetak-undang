import {
  assetsToPublish,
  buildPublishedSnapshot,
  isValidPublishedSnapshot,
  isValidSlug,
  sanitizeSnapshotForPublish,
  validateRsvp,
  validateSlug,
  validateWish,
  type Attendance,
  type DigitalSettings,
  type PublishedSnapshot,
} from '@/domain/digital';
import type { PageElement, Project, ProjectAsset, ProjectPage } from '@/domain/project';
import { isSafeStorageId } from '@/domain/safety';

/**
 * Klien Supabase khusus menerbitkan undangan digital.
 *
 * Tanpa konfigurasi (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY kosong)
 * semua fitur lokal tetap jalan; fungsi terbit di sini hanya dipanggil
 * sesudah pengguna menekan Terbitkan dan login. Paket supabase-js dimuat
 * dinamis agar halaman tamu tetap ringan.
 */

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export const SUPABASE_NOT_CONFIGURED_MESSAGE =
  'Penyiapan server undangan digital (Supabase) belum ada, jadi undangan belum bisa diterbitkan. ' +
  'Pengaturan, pratinjau, dan tautan per tamu tetap bisa dipakai di perangkat ini. ' +
  'Ikuti langkah "Menyiapkan Supabase" di README untuk mengaktifkannya.';

export function getSupabaseConfig(
  env: Record<string, string | undefined> = (import.meta as { env?: Record<string, string | undefined> }).env ?? {},
): SupabaseConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') return null;
  } catch {
    return null;
  }
  return { url: url.replace(/\/+$/, ''), anonKey };
}

export function isSupabaseConfigured(
  env?: Record<string, string | undefined>,
): boolean {
  return getSupabaseConfig(env) !== null;
}

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

async function createClient(config: SupabaseConfig) {
  const { createClient: create } = await import('@supabase/supabase-js');
  return create(config.url, config.anonKey);
}

async function requireClient(config: SupabaseConfig | null): Promise<SupabaseClient> {
  if (!config) throw new Error(SUPABASE_NOT_CONFIGURED_MESSAGE);
  return createClient(config);
}

export interface PublishUser {
  id: string;
  email: string;
}

export async function getPublishUser(
  config: SupabaseConfig | null,
): Promise<PublishUser | null> {
  if (!config) return null;
  const client = await createClient(config);
  const { data } = await client.auth.getUser();
  if (!data.user) return null;
  return { id: data.user.id, email: data.user.email ?? '' };
}

export async function signUpPublisher(
  config: SupabaseConfig | null,
  email: string,
  password: string,
): Promise<string> {
  const client = await requireClient(config);
  const { data, error } = await client.auth.signUp({ email: email.trim(), password });
  if (error) {
    throw new Error('Daftar gagal. Pastikan email valid dan kata sandi memenuhi syarat minimal.');
  }
  return data.session
    ? 'Akun dibuat dan Anda sudah masuk. Sekarang undangan bisa diterbitkan.'
    : 'Akun dibuat. Periksa email Anda untuk konfirmasi, lalu masuk kembali di sini.';
}

export async function signInPublisher(
  config: SupabaseConfig | null,
  email: string,
  password: string,
): Promise<PublishUser> {
  const client = await requireClient(config);
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error || !data.user) {
    throw new Error('Masuk gagal: email atau kata sandi tidak cocok.');
  }
  return { id: data.user.id, email: data.user.email ?? email.trim() };
}

export async function signInPublisherWithEmailLink(
  config: SupabaseConfig | null,
  email: string,
  redirectTo: string,
): Promise<string> {
  const client = await requireClient(config);
  const { error } = await client.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: redirectTo },
  });
  if (error) throw new Error(`Tautan masuk gagal dikirim: ${error.message}`);
  return 'Tautan masuk sudah dikirim ke email Anda. Buka tautan itu, lalu kembali ke halaman ini.';
}

export async function signOutPublisher(config: SupabaseConfig | null): Promise<void> {
  if (!config) return;
  const client = await createClient(config);
  await client.auth.signOut();
}

/* ---------------- Terbitkan / cabut ---------------- */

const STORAGE_BUCKET = 'invitation-assets';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_BASE64_LENGTH = Math.ceil((MAX_UPLOAD_BYTES * 4) / 3) + 64;

function dataUrlToBlob(dataUrl: string): { blob: Blob; contentType: string; extension: string } {
  if (dataUrl.length > MAX_BASE64_LENGTH + 256) {
    throw new Error('Ukuran berkas melebihi batas unggahan 10 MB.');
  }
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl);
  if (!match) throw new Error('Berkas unggahan tidak bisa dibaca untuk diterbitkan.');
  const rawType = (match[1] || '').toLowerCase();
  const normalizedType =
    rawType === 'audio/mp3'
      ? 'audio/mpeg'
      : rawType === 'audio/x-m4a' || rawType === 'audio/m4a'
        ? 'audio/mp4'
        : rawType === 'image/jpg'
          ? 'image/jpeg'
          : rawType;
  const extensionByType: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/ogg': 'ogg',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
  };
  const extension = extensionByType[normalizedType];
  if (!extension) {
    throw new Error(
      `Format berkas "${rawType || 'tidak dikenal'}" tidak didukung untuk diterbitkan. Gunakan foto JPG/PNG/WebP/GIF atau audio MP3/M4A/OGG/WAV.`,
    );
  }
  const isBase64 = Boolean(match[2]);
  const payload = match[3] ?? '';
  let bytes: Uint8Array;
  if (isBase64) {
    if (payload.length > MAX_BASE64_LENGTH) {
      throw new Error('Ukuran berkas melebihi batas unggahan 10 MB.');
    }
    const binary = atob(payload);
    if (binary.length > MAX_UPLOAD_BYTES) {
      throw new Error('Ukuran berkas melebihi batas unggahan 10 MB.');
    }
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  } else {
    bytes = new TextEncoder().encode(decodeURIComponent(payload));
    if (bytes.byteLength > MAX_UPLOAD_BYTES) {
      throw new Error('Ukuran berkas melebihi batas unggahan 10 MB.');
    }
  }
  return {
    blob: new Blob([bytes.buffer as ArrayBuffer], { type: normalizedType }),
    contentType: normalizedType,
    extension,
  };
}

export interface PublishResult {
  invitationId: string;
  slug: string;
  publishedAt: string;
  snapshot: PublishedSnapshot;
}

export async function publishInvitation(
  config: SupabaseConfig | null,
  input: {
    project: Project;
    pages: ProjectPage[];
    elementsByPage: Map<string, PageElement[]>;
    settings: DigitalSettings;
    assets: ProjectAsset[];
  },
): Promise<PublishResult> {
  const slug = input.settings.slug.trim();
  const slugError = validateSlug(slug);
  if (slugError) throw new Error(slugError);
  const client = await requireClient(config);
  const { data: userData } = await client.auth.getUser();
  const user = userData.user;
  if (!user) {
    throw new Error('Masuk dulu dengan akun penerbit sebelum menerbitkan undangan.');
  }

  const { data: existing, error: existingError } = await client
    .from('published_invitations')
    .select('id, owner_id, slug')
    .eq('slug', slug)
    .maybeSingle();
  if (existingError) throw new Error(`Memeriksa alamat tautan gagal: ${existingError.message}`);
  if (existing && existing.owner_id !== user.id) {
    throw new Error('Alamat tautan itu sudah dipakai undangan lain. Pilih alamat lain.');
  }

  // Unggah foto galeri, QRIS, musik, dan foto desain yang dipakai.
  const assetUrlById = new Map<string, string>();
  for (const asset of assetsToPublish(input)) {
    if (!isSafeStorageId(asset.id)) {
      throw new Error(`Identitas berkas "${asset.originalFileName}" tidak valid untuk diunggah.`);
    }
    const { blob, contentType, extension } = dataUrlToBlob(asset.dataUrl);
    const path = `${user.id}/${slug}/${asset.id}.${extension}`;
    const { error: uploadError } = await client.storage
      .from(STORAGE_BUCKET)
      .upload(path, blob, { upsert: true, contentType });
    if (uploadError) {
      throw new Error(`Mengunggah berkas "${asset.originalFileName}" gagal: ${uploadError.message}`);
    }
    const { data: publicData } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    assetUrlById.set(asset.id, publicData.publicUrl);
  }

  const snapshot = buildPublishedSnapshot({ ...input, assetUrlById });
  const publicSnapshot = sanitizeSnapshotForPublish(snapshot);
  const row = {
    owner_id: user.id,
    slug,
    project_id: input.project.id,
    title: snapshot.projectName,
    snapshot: publicSnapshot,
    is_active: true,
    published_at: snapshot.publishedAt,
  };

  const previousId = input.project.publish.invitationId;
  let invitationId: string;
  if (previousId && (!existing || existing.id === previousId)) {
    const { data, error } = await client
      .from('published_invitations')
      .update(row)
      .eq('id', previousId)
      .eq('owner_id', user.id)
      .select('id')
      .single();
    if (error || !data) throw new Error(`Menerbitkan gagal: ${error?.message ?? 'tidak dikenal.'}`);
    invitationId = data.id as string;
  } else {
    const { data, error } = await client
      .from('published_invitations')
      .upsert(row, { onConflict: 'slug' })
      .select('id')
      .single();
    if (error || !data) throw new Error(`Menerbitkan gagal: ${error?.message ?? 'tidak dikenal.'}`);
    invitationId = data.id as string;
  }

  return { invitationId, slug, publishedAt: snapshot.publishedAt, snapshot };
}

export async function withdrawInvitation(
  config: SupabaseConfig | null,
  input: { invitationId?: string | null; slug: string },
): Promise<void> {
  const client = await requireClient(config);
  const { data: userData } = await client.auth.getUser();
  if (!userData.user) throw new Error('Masuk dulu dengan akun penerbit untuk mencabut terbitan.');
  let query = client
    .from('published_invitations')
    .update({ is_active: false })
    .eq('owner_id', userData.user.id);
  query = input.invitationId
    ? query.eq('id', input.invitationId)
    : query.eq('slug', input.slug.trim());
  const { error } = await query;
  if (error) throw new Error(`Mencabut terbitan gagal: ${error.message}`);
}

/* ---------------- Halaman publik ---------------- */

export interface PublicInvitation {
  invitationId: string;
  snapshot: PublishedSnapshot;
}

export async function fetchPublishedInvitation(
  config: SupabaseConfig | null,
  slug: string,
): Promise<PublicInvitation | null> {
  if (!config) return null;
  const trimmedSlug = slug.trim();
  if (!isValidSlug(trimmedSlug)) return null;
  const client = await createClient(config);
  const { data, error } = await client
    .from('published_invitations')
    .select('id, snapshot')
    .eq('slug', trimmedSlug)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw new Error('Undangan tidak bisa dimuat saat ini. Coba lagi sebentar lagi.');
  if (!data || !isValidPublishedSnapshot(data.snapshot)) return null;
  return {
    invitationId: data.id as string,
    snapshot: sanitizeSnapshotForPublish(data.snapshot),
  };
}

export interface PublicWish {
  id: string;
  name: string;
  message: string;
  createdAt: string;
}

export async function fetchPublicWishes(
  config: SupabaseConfig | null,
  invitationId: string,
): Promise<PublicWish[]> {
  if (!config) return [];
  const client = await createClient(config);
  const { data, error } = await client
    .from('wishes')
    .select('id, name, message, created_at')
    .eq('invitation_id', invitationId)
    .eq('is_visible', true)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error(`Ucapan tidak bisa dimuat: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    message: row.message as string,
    createdAt: row.created_at as string,
  }));
}

export async function submitPublicRsvp(
  config: SupabaseConfig | null,
  invitationId: string,
  input: { name: string; attendance: Attendance; guestCount: number; message: string },
): Promise<void> {
  const validation = validateRsvp(input);
  if (validation) throw new Error(validation);
  const client = await requireClient(config);
  const { error } = await client.from('rsvps').insert({
    invitation_id: invitationId,
    name: input.name.trim(),
    attendance: input.attendance,
    guest_count: input.attendance === 'tidak' ? 0 : input.guestCount,
    message: input.message.trim(),
  });
  if (error) throw new Error(`RSVP gagal terkirim: ${error.message}`);
}

export async function submitPublicWish(
  config: SupabaseConfig | null,
  invitationId: string,
  input: { name: string; message: string },
): Promise<void> {
  const validation = validateWish(input.name, input.message);
  if (validation) throw new Error(validation);
  const client = await requireClient(config);
  const { error } = await client.from('wishes').insert({
    invitation_id: invitationId,
    name: input.name.trim(),
    message: input.message.trim(),
    is_visible: true,
  });
  if (error) throw new Error(`Ucapan gagal terkirim: ${error.message}`);
}

/* ---------------- RSVP/ucapan untuk pemilik ---------------- */

export interface OwnerResponse {
  id: string;
  kind: 'rsvp' | 'ucapan';
  name: string;
  attendance: Attendance | null;
  guestCount: number;
  message: string;
  createdAt: string;
}

export async function fetchOwnerResponses(
  config: SupabaseConfig | null,
  invitationId: string,
): Promise<OwnerResponse[]> {
  const client = await requireClient(config);
  const [rsvps, wishes] = await Promise.all([
    client
      .from('rsvps')
      .select('id, name, attendance, guest_count, message, created_at')
      .eq('invitation_id', invitationId)
      .order('created_at', { ascending: false })
      .limit(500),
    client
      .from('wishes')
      .select('id, name, message, created_at')
      .eq('invitation_id', invitationId)
      .order('created_at', { ascending: false })
      .limit(500),
  ]);
  if (rsvps.error) throw new Error(`RSVP tidak bisa dimuat: ${rsvps.error.message}`);
  if (wishes.error) throw new Error(`Ucapan tidak bisa dimuat: ${wishes.error.message}`);
  const rows: OwnerResponse[] = [
    ...(rsvps.data ?? []).map((row) => ({
      id: row.id as string,
      kind: 'rsvp' as const,
      name: row.name as string,
      attendance: row.attendance as Attendance,
      guestCount: row.guest_count as number,
      message: (row.message as string) ?? '',
      createdAt: row.created_at as string,
    })),
    ...(wishes.data ?? []).map((row) => ({
      id: row.id as string,
      kind: 'ucapan' as const,
      name: row.name as string,
      attendance: null,
      guestCount: 0,
      message: row.message as string,
      createdAt: row.created_at as string,
    })),
  ];
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
