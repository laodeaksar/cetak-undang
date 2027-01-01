-- CetakUndang — Penguatan keamanan undangan digital & penyimpanan (hasil audit).
-- Jalankan di Supabase SQL Editor atau `supabase db push` hanya atas perintah pemilik.
--
-- Yang diperkuat:
-- 1. Publik (anon) hanya bisa membaca kolom publik published_invitations
--    (owner_id dan project_id tidak ikut terbuka ke pengunjung anonim).
-- 2. Ukuran snapshot JSON dibatasi maksimal 2 MB.
-- 3. Konsistensi guest_count pada tabel rsvps dikunci di database:
--    bila tidak hadir maka guest_count wajib 0; selain itu 1..10.
-- 4. Kebijakan daftar isi storage.objects dibatasi untuk pemilik folder saja
--    (tautan publik berkas di bucket public tetap bekerja seperti biasa).

revoke select on public.published_invitations from anon;
grant select (id, slug, title, snapshot, is_active, published_at)
  on public.published_invitations to anon;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'published_invitations_snapshot_size_check'
  ) then
    alter table public.published_invitations
      add constraint published_invitations_snapshot_size_check
      check (octet_length(snapshot::text) <= 2097152);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'rsvps_attendance_guest_count_check'
  ) then
    alter table public.rsvps
      add constraint rsvps_attendance_guest_count_check
      check (
        (attendance = 'tidak' and guest_count = 0)
        or (attendance in ('hadir', 'ragu') and guest_count between 1 and 10)
      );
  end if;
end $$;

drop policy if exists "publik membaca berkas undangan" on storage.objects;
drop policy if exists "pemilik melihat daftar berkas undangan" on storage.objects;
create policy "pemilik melihat daftar berkas undangan"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'invitation-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
