-- CetakUndang Tahap 6 — undangan digital.
-- Jalankan di Supabase SQL Editor atau `supabase db push`.
-- Desain/label tetap lokal tanpa login; server hanya memegang salinan
-- undangan terbit, RSVP, ucapan, dan berkas galeri/QRIS/musik terbit.

create extension if not exists pgcrypto;

create table if not exists public.published_invitations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  project_id text not null,
  title text not null default '',
  snapshot jsonb not null,
  is_active boolean not null default true,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.published_invitations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  attendance text not null check (attendance in ('hadir', 'tidak', 'ragu')),
  guest_count integer not null default 0 check (guest_count between 0 and 10),
  message text not null default '' check (char_length(message) <= 500),
  created_at timestamptz not null default now(),
  check (name !~* '(https?://|www\.)' and message !~* '(https?://|www\.)')
);

create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.published_invitations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  message text not null check (char_length(btrim(message)) between 1 and 500),
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  check (name !~* '(https?://|www\.)' and message !~* '(https?://|www\.)')
);

create index if not exists published_invitations_owner_idx
  on public.published_invitations (owner_id);
create index if not exists rsvps_invitation_created_idx
  on public.rsvps (invitation_id, created_at desc);
create index if not exists wishes_invitation_created_idx
  on public.wishes (invitation_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists published_invitations_set_updated_at on public.published_invitations;
create trigger published_invitations_set_updated_at
  before update on public.published_invitations
  for each row execute function public.set_updated_at();

-- Perlindungan spam dasar: maksimal 30 RSVP dan 30 ucapan per undangan
-- per menit. Validasi panjang dan larangan tautan ada di check constraint.
create or replace function public.limit_invitation_submissions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
begin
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

drop trigger if exists rsvps_rate_limit on public.rsvps;
create trigger rsvps_rate_limit
  before insert on public.rsvps
  for each row execute function public.limit_invitation_submissions();

drop trigger if exists wishes_rate_limit on public.wishes;
create trigger wishes_rate_limit
  before insert on public.wishes
  for each row execute function public.limit_invitation_submissions();

alter table public.published_invitations enable row level security;
alter table public.rsvps enable row level security;
alter table public.wishes enable row level security;

grant select, insert, update, delete on public.published_invitations to authenticated;
grant select on public.published_invitations to anon;
grant insert on public.rsvps to anon, authenticated;
grant select, update, delete on public.rsvps to authenticated;
grant select, insert on public.wishes to anon, authenticated;
grant update, delete on public.wishes to authenticated;

-- Undangan terbit: publik hanya membaca yang aktif; pemilik mengelola miliknya.
drop policy if exists "publik membaca undangan aktif" on public.published_invitations;
create policy "publik membaca undangan aktif"
  on public.published_invitations for select
  to anon, authenticated
  using (is_active or owner_id = auth.uid());

drop policy if exists "pemilik menerbitkan undangannya" on public.published_invitations;
create policy "pemilik menerbitkan undangannya"
  on public.published_invitations for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "pemilik memperbarui undangannya" on public.published_invitations;
create policy "pemilik memperbarui undangannya"
  on public.published_invitations for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "pemilik menghapus undangannya" on public.published_invitations;
create policy "pemilik menghapus undangannya"
  on public.published_invitations for delete
  to authenticated
  using (owner_id = auth.uid());

-- RSVP: tamu hanya menambah ke undangan aktif; hanya pemilik yang membaca.
drop policy if exists "tamu menambah rsvp undangan aktif" on public.rsvps;
create policy "tamu menambah rsvp undangan aktif"
  on public.rsvps for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.published_invitations
      where id = invitation_id and is_active
    )
  );

drop policy if exists "pemilik membaca rsvp" on public.rsvps;
create policy "pemilik membaca rsvp"
  on public.rsvps for select
  to authenticated
  using (
    exists (
      select 1 from public.published_invitations
      where id = invitation_id and owner_id = auth.uid()
    )
  );

drop policy if exists "pemilik mengubah rsvp" on public.rsvps;
create policy "pemilik mengubah rsvp"
  on public.rsvps for update
  to authenticated
  using (
    exists (
      select 1 from public.published_invitations
      where id = invitation_id and owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.published_invitations
      where id = invitation_id and owner_id = auth.uid()
    )
  );

drop policy if exists "pemilik menghapus rsvp" on public.rsvps;
create policy "pemilik menghapus rsvp"
  on public.rsvps for delete
  to authenticated
  using (
    exists (
      select 1 from public.published_invitations
      where id = invitation_id and owner_id = auth.uid()
    )
  );

-- Ucapan: tamu menambah ke undangan aktif; yang tampil dibaca publik,
-- pemilik membaca semuanya dan bisa menyembunyikan/menghapus.
drop policy if exists "tamu menambah ucapan undangan aktif" on public.wishes;
create policy "tamu menambah ucapan undangan aktif"
  on public.wishes for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.published_invitations
      where id = invitation_id and is_active
    )
  );

drop policy if exists "publik membaca ucapan tampil" on public.wishes;
create policy "publik membaca ucapan tampil"
  on public.wishes for select
  to anon, authenticated
  using (
    (
      is_visible
      and exists (
        select 1 from public.published_invitations
        where id = invitation_id and is_active
      )
    )
    or exists (
      select 1 from public.published_invitations
      where id = invitation_id and owner_id = auth.uid()
    )
  );

drop policy if exists "pemilik mengubah ucapan" on public.wishes;
create policy "pemilik mengubah ucapan"
  on public.wishes for update
  to authenticated
  using (
    exists (
      select 1 from public.published_invitations
      where id = invitation_id and owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.published_invitations
      where id = invitation_id and owner_id = auth.uid()
    )
  );

drop policy if exists "pemilik menghapus ucapan" on public.wishes;
create policy "pemilik menghapus ucapan"
  on public.wishes for delete
  to authenticated
  using (
    exists (
      select 1 from public.published_invitations
      where id = invitation_id and owner_id = auth.uid()
    )
  );

-- Storage foto galeri, QRIS, musik, dan foto desain terbit.
-- Jalur berkas: <id-pemilik>/<slug>/<id-aset>.<ekstensi>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'invitation-assets',
  'invitation-assets',
  true,
  10485760,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/x-wav'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "publik membaca berkas undangan" on storage.objects;
create policy "publik membaca berkas undangan"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'invitation-assets');

drop policy if exists "pemilik mengunggah berkas undangan" on storage.objects;
create policy "pemilik mengunggah berkas undangan"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'invitation-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "pemilik memperbarui berkas undangan" on storage.objects;
create policy "pemilik memperbarui berkas undangan"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'invitation-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'invitation-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "pemilik menghapus berkas undangan" on storage.objects;
create policy "pemilik menghapus berkas undangan"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'invitation-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
