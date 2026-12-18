-- Supabase migration: snapshot dashboard berversi + RPC baca untuk API Python.
-- Jalankan lewat Supabase CLI: `supabase db push` (atau tempel di SQL Editor).

create table if not exists public.dashboard_snapshots (
  load_id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  activated_at timestamptz,
  is_active boolean not null default false,
  git_sha text,
  source_note text,
  checksum text,
  payload jsonb not null,
  quality jsonb not null default '{}'::jsonb
);

comment on table public.dashboard_snapshots is
  'Snapshot payload dashboard (meta, regions, records, province, quality, correlations) yang dibangun ETL Python. Hanya satu snapshot aktif; anon hanya dapat membaca lewat RPC get_dashboard().';

-- Hanya boleh ada satu snapshot aktif.
create unique index if not exists dashboard_snapshots_one_active_idx
  on public.dashboard_snapshots (is_active)
  where is_active;

create index if not exists dashboard_snapshots_created_at_idx
  on public.dashboard_snapshots (created_at desc);

-- RLS: tabel dasar tertutup untuk anon/authenticated.
alter table public.dashboard_snapshots enable row level security;
revoke all on table public.dashboard_snapshots from anon, authenticated;
grant select, insert, update, delete on table public.dashboard_snapshots to service_role;

-- Baca snapshot aktif (dipanggil API Python memakai anon/publishable key).
create or replace function public.get_dashboard()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'data', s.payload,
    'meta', jsonb_build_object(
      'load_id', s.load_id,
      'updated_at', coalesce(s.activated_at, s.created_at),
      'git_sha', s.git_sha,
      'source', 'supabase'
    )
  )
  from public.dashboard_snapshots s
  where s.is_active = true
  limit 1;
$$;

revoke all on function public.get_dashboard() from public;
grant execute on function public.get_dashboard() to anon, authenticated, service_role;

-- Metadata ringkas untuk health check / footer.
create or replace function public.get_dashboard_meta()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'load_id', s.load_id,
    'updated_at', coalesce(s.activated_at, s.created_at),
    'git_sha', s.git_sha,
    'generated_at', s.payload -> 'meta' ->> 'generatedAt',
    'region_count', (s.payload -> 'meta' ->> 'regionCount')::int,
    'source', 'supabase'
  )
  from public.dashboard_snapshots s
  where s.is_active = true
  limit 1;
$$;

revoke all on function public.get_dashboard_meta() from public;
grant execute on function public.get_dashboard_meta() to anon, authenticated, service_role;

-- Aktivasi atomik: hanya service_role (ETL) yang boleh memanggil.
create or replace function public.activate_dashboard(p_load_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_found boolean;
  v_at timestamptz := now();
begin
  select exists(select 1 from public.dashboard_snapshots where load_id = p_load_id) into v_found;
  if not v_found then
    raise exception 'load_id tidak ditemukan: %', p_load_id using errcode = 'P0002';
  end if;

  update public.dashboard_snapshots
    set is_active = false
    where is_active = true and load_id <> p_load_id;

  update public.dashboard_snapshots
    set is_active = true, activated_at = v_at
    where load_id = p_load_id;

  return jsonb_build_object('active_load_id', p_load_id, 'activated_at', v_at);
end;
$$;

revoke all on function public.activate_dashboard(uuid) from public;
grant execute on function public.activate_dashboard(uuid) to service_role;

-- Nonaktifkan snapshot (rollback manual oleh operator/ETL).
create or replace function public.deactivate_dashboard(p_load_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.dashboard_snapshots set is_active = false where load_id = p_load_id;
$$;

revoke all on function public.deactivate_dashboard(uuid) from public;
grant execute on function public.deactivate_dashboard(uuid) to service_role;

-- Storage bucket untuk snapshot JSON/CSV mentah (privat). Jalankan idempoten.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dashboard-raw', 'dashboard-raw', false, 10485760, array['application/json', 'text/csv', 'application/zip'])
on conflict (id) do update set public = false;

-- Hanya service_role yang boleh mengelola objek pada bucket privat.
create policy "service_role_all_dashboard_raw"
  on storage.objects
  for all
  to service_role
  using (bucket_id = 'dashboard-raw')
  with check (bucket_id = 'dashboard-raw');
