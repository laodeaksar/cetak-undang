-- CetakUndang — Penguatan keamanan lanjutan (hasil analisa keamanan).
-- Jalankan di Supabase SQL Editor atau `supabase db push` hanya atas perintah pemilik.
--
-- Yang diperkuat:
-- 1. Kunci `search_path` pada fungsi trigger `set_updated_at()`.
-- 2. Kunci batas laju kirim RSVP/ucapan dengan advisory lock per undangan
--    agar permintaan serentak tidak melewati batas 30 kiriman per menit.
-- 3. Blokir alamat tautan (slug) terlarang sistem di level database.
-- 4. Perkuat penyaring tautan spam pada RSVP & ucapan (termasuk pemendek tautan umum).
-- 5. Cegah segmen jalur `..` pada unggahan berkas storage `invitation-assets`.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.limit_invitation_submissions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.invitation_id::text || ':' || tg_table_name));
  if tg_table_name = 'rsvps' then
    select count(*) into recent_count
    from public.rsvps
    where invitation_id = new.invitation_id
      and created_at > now() - interval '1 minute';
  else
    select count(*) into recent_count
    from public.wishes
    where invitation_id = new.invitation_id
      and created_at > now() - interval '1 minute';
  end if;
  if recent_count >= 30 then
    raise exception 'Terlalu banyak kiriman dalam waktu singkat. Coba lagi sebentar lagi.';
  end if;
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'published_invitations_reserved_slug_check'
  ) then
    alter table public.published_invitations
      add constraint published_invitations_reserved_slug_check
      check (
        slug not in (
          'admin', 'api', 'login', 'masuk', 'daftar', 'proyek', 'u',
          'pengaturan', 'cetakundang', 'www', 'app', 'auth', 'supabase'
        )
      ) not valid;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'rsvps_no_shortlink_spam_check'
  ) then
    alter table public.rsvps
      add constraint rsvps_no_shortlink_spam_check
      check (
        name !~* '\m(bit\.ly|tinyurl\.com|t\.me|wa\.me|s\.id|cutt\.ly|shorturl\.at)/'
        and message !~* '\m(bit\.ly|tinyurl\.com|t\.me|wa\.me|s\.id|cutt\.ly|shorturl\.at)/'
      ) not valid;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'wishes_no_shortlink_spam_check'
  ) then
    alter table public.wishes
      add constraint wishes_no_shortlink_spam_check
      check (
        name !~* '\m(bit\.ly|tinyurl\.com|t\.me|wa\.me|s\.id|cutt\.ly|shorturl\.at)/'
        and message !~* '\m(bit\.ly|tinyurl\.com|t\.me|wa\.me|s\.id|cutt\.ly|shorturl\.at)/'
      ) not valid;
  end if;
end $$;

drop policy if exists "pemilik mengunggah berkas undangan" on storage.objects;
create policy "pemilik mengunggah berkas undangan"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'invitation-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
    and name !~ '\.\.'
  );

drop policy if exists "pemilik memperbarui berkas undangan" on storage.objects;
create policy "pemilik memperbarui berkas undangan"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'invitation-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
    and name !~ '\.\.'
  )
  with check (
    bucket_id = 'invitation-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
    and name !~ '\.\.'
  );
