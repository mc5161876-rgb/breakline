create table public.player_profiles (
  id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (display_name ~ '^[a-zA-Z0-9_ -]{2,20}$' and display_name = btrim(display_name)),
  avatar smallint not null default 0 check (avatar between 0 and 5),
  settings jsonb not null default '{}'::jsonb check (
    jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 32768
  )
);
alter table public.player_profiles enable row level security;
revoke all on public.player_profiles from public, anon, authenticated;
grant select, insert, update(display_name, avatar, settings) on public.player_profiles to authenticated;
create policy "read own profile" on public.player_profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "create own profile" on public.player_profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "edit own profile" on public.player_profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
