-- Permanent Data2Coin customer references. One customer reference is shared across all
-- direct-purchase services for the same normalized payer mobile number.
create table if not exists public.data2coin_customers (
  id uuid primary key default gen_random_uuid(),
  customer_reference text not null unique,
  phone text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.data2coin_customers enable row level security;
revoke all on public.data2coin_customers from anon, authenticated;
grant all on public.data2coin_customers to service_role;
alter table public.live_data_orders add column if not exists customer_reference text;
alter table public.live_airtime_orders add column if not exists customer_reference text;
alter table public.live_utility_orders add column if not exists customer_reference text;
create or replace function public.assign_data2coin_customer_reference()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
  v_phone text;
  v_reference text;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_i integer;
begin
  v_phone := regexp_replace(coalesce(new.payer_phone, ''), '\D', '', 'g');
  if v_phone = '' then new.customer_reference := null; return new; end if;
  if new.customer_reference is not null and tg_op = 'UPDATE'
     and v_phone = regexp_replace(coalesce(old.payer_phone, ''), '\D', '', 'g') then
    return new;
  end if;
  loop
    v_reference := 'D2C-';
    for v_i in 1..5 loop
      v_reference := v_reference || substr(v_alphabet, floor(random() * length(v_alphabet))::integer + 1, 1);
    end loop;
    begin
      insert into public.data2coin_customers(customer_reference, phone, updated_at)
      values (v_reference, v_phone, now())
      on conflict (phone) do update set updated_at = now()
      returning customer_reference into v_reference;
      exit;
    exception when unique_violation then
      -- Retry if another customer already owns this randomly generated reference.
    end;
  end loop;
  new.customer_reference := v_reference;
  return new;
end;
$$;
drop trigger if exists trg_live_data_customer_reference on public.live_data_orders;
create trigger trg_live_data_customer_reference before insert or update of payer_phone on public.live_data_orders
for each row execute function public.assign_data2coin_customer_reference();
drop trigger if exists trg_live_airtime_customer_reference on public.live_airtime_orders;
create trigger trg_live_airtime_customer_reference before insert or update of payer_phone on public.live_airtime_orders
for each row execute function public.assign_data2coin_customer_reference();
drop trigger if exists trg_live_utility_customer_reference on public.live_utility_orders;
create trigger trg_live_utility_customer_reference before insert or update of payer_phone on public.live_utility_orders
for each row execute function public.assign_data2coin_customer_reference();
update public.live_data_orders set payer_phone = payer_phone where customer_reference is null;
update public.live_airtime_orders set payer_phone = payer_phone where customer_reference is null;
update public.live_utility_orders set payer_phone = payer_phone where customer_reference is null;
create index if not exists live_data_orders_customer_reference_idx on public.live_data_orders(customer_reference);
create index if not exists live_airtime_orders_customer_reference_idx on public.live_airtime_orders(customer_reference);
create index if not exists live_utility_orders_customer_reference_idx on public.live_utility_orders(customer_reference);
