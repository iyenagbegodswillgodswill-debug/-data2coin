-- Data2Coin advertising campaigns and seasonal site appearance.
-- Applied to Supabase project lulbwtfxavlddcemyfyx on 2026-12-19.
-- Media files use the existing public bigmk-furniture Storage bucket under ads/.

create table if not exists public.data2coin_advertisements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 120),
  advertiser_name text not null default 'Data2Coin' check (char_length(advertiser_name) between 2 and 120),
  description text not null default '' check (char_length(description) <= 500),
  media_path text,
  media_type text not null default 'image' check (media_type in ('image','video')),
  target_url text,
  placement text not null default 'home_banner' check (placement in ('home_banner','home_inline')),
  status text not null default 'draft' check (status in ('draft','approved','active','paused','ended')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists data2coin_ads_public_schedule_idx
  on public.data2coin_advertisements (status, starts_at, ends_at, placement);
alter table public.data2coin_advertisements enable row level security;
drop policy if exists "Public can view currently running Data2Coin ads" on public.data2coin_advertisements;
create policy "Public can view currently running Data2Coin ads"
on public.data2coin_advertisements for select to anon, authenticated
using (status = 'active' and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
drop policy if exists "Data2Coin admins manage advertisements" on public.data2coin_advertisements;
create policy "Data2Coin admins manage advertisements"
on public.data2coin_advertisements for all to authenticated
using (exists (select 1 from public.admin_users au where au.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users au where au.user_id = (select auth.uid())));
grant select on public.data2coin_advertisements to anon, authenticated;
grant insert, update, delete, select on public.data2coin_advertisements to authenticated;

create table if not exists public.data2coin_site_settings (
  id smallint primary key default 1 check (id = 1),
  theme_mode text not null default 'auto' check (theme_mode in ('auto','standard','christmas','new_year','valentines','easter','rainy','dry','summer','winter')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.data2coin_site_settings (id, theme_mode) values (1, 'auto') on conflict (id) do nothing;
alter table public.data2coin_site_settings enable row level security;
drop policy if exists "Public can read Data2Coin theme setting" on public.data2coin_site_settings;
create policy "Public can read Data2Coin theme setting" on public.data2coin_site_settings for select to anon, authenticated using (id = 1);
drop policy if exists "Data2Coin admins manage site theme" on public.data2coin_site_settings;
create policy "Data2Coin admins manage site theme"
on public.data2coin_site_settings for all to authenticated
using (exists (select 1 from public.admin_users au where au.user_id = (select auth.uid())))
with check (exists (select 1 from public.admin_users au where au.user_id = (select auth.uid())));
grant select on public.data2coin_site_settings to anon, authenticated;
grant insert, update, delete on public.data2coin_site_settings to authenticated;
