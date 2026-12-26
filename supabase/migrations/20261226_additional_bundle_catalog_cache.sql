create table if not exists public.additional_bundle_catalog_cache (
  network text primary key check (network in ('MTN','Telecel','AT')),
  catalogue jsonb not null,
  fetched_at timestamptz not null default now(),
  etag text,
  supplier_status integer not null default 200
);
alter table public.additional_bundle_catalog_cache enable row level security;
revoke all on table public.additional_bundle_catalog_cache from anon, authenticated;
grant all on table public.additional_bundle_catalog_cache to service_role;
comment on table public.additional_bundle_catalog_cache is 'Private cache for additional bundle catalogue; separate from existing package catalogue.';