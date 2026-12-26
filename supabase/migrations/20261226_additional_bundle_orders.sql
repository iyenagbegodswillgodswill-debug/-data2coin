-- Data2Coin additional bundle orders (isolated additive table).
-- This migration is intentionally separate from live_data_orders, live_airtime_orders,
-- live_utility_orders, customer checkout, and existing fulfilment functions.
-- Do not expose this table directly to anon/authenticated clients; use admin-verified
-- Edge Functions with the service role after manual MoMo confirmation.

create table if not exists public.additional_bundle_orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  network text not null check (network in ('MTN', 'Telecel', 'AT')),
  product_type text not null check (product_type in ('standard', 'special')),
  product_family text,
  product_name text not null,
  product_size text,
  validity text,

  -- Preserve the exact supplier identifiers returned by /bundles/catalog.
  supplier_value text,
  supplier_pack_id text,
  supplier_amount_ghs numeric(12,2) not null check (supplier_amount_ghs > 0),
  supplier_cost_ghs numeric(12,2) not null check (supplier_cost_ghs > 0),
  supplier_product_snapshot jsonb not null default '{}'::jsonb,

  -- Separate customer price; do not send this amount to KiNG FLEXY.
  retail_price_ghs numeric(12,2) not null check (retail_price_ghs > 0),
  markup_rate numeric(6,4) not null default 0.05 check (markup_rate = 0.05),

  recipient_phone text not null,
  payer_phone text not null,
  customer_reference text,
  payment_reference text not null unique,
  supplier_reference text not null unique,

  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'rejected', 'refund_required', 'manual_review')),
  fulfillment_status text not null default 'not_started'
    check (fulfillment_status in ('not_started', 'processing', 'pending_provider', 'delivered', 'failed', 'manual_review')),

  payment_fee_ghs numeric(12,2),
  paid_at timestamptz,
  delivered_at timestamptz,

  payment_approved_by uuid,
  payment_approved_at timestamptz,
  payment_approval_method text,
  payment_approval_note text,

  provider_order_id text,
  provider_order_reference text,
  provider_message text,
  provider_response jsonb not null default '{}'::jsonb,

  tracking_token uuid not null unique default gen_random_uuid(),

  constraint additional_bundle_product_identity_check check (
    (product_type = 'standard' and supplier_value is not null and length(supplier_value) > 0 and supplier_pack_id is null)
    or
    (product_type = 'special' and supplier_pack_id is not null and length(supplier_pack_id) > 0)
  )
);

create index if not exists additional_bundle_orders_created_at_idx
  on public.additional_bundle_orders (created_at desc);
create index if not exists additional_bundle_orders_status_idx
  on public.additional_bundle_orders (payment_status, fulfillment_status);
create index if not exists additional_bundle_orders_supplier_reference_idx
  on public.additional_bundle_orders (supplier_reference);

alter table public.additional_bundle_orders enable row level security;

-- No direct client policies: access is only through server-side functions that
-- verify the administrator and use the Supabase service role.
revoke all on table public.additional_bundle_orders from anon, authenticated;
grant all on table public.additional_bundle_orders to service_role;

comment on table public.additional_bundle_orders is
  'Isolated Data2Coin Standard/Special bundle orders. Separate from existing customer order tables and checkout.';
