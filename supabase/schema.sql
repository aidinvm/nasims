-- Nasim's Agentic Drop Platform — PostgreSQL / Supabase Schema
-- Compliant with AHS Food Safety (AR 31/2006) & City of Calgary Bylaw 1P2007

create extension if not exists "pgcrypto";

create type drop_status as enum ('DRAFT', 'WAITLIST', 'LIVE', 'SOLD_OUT', 'CLOSED', 'COMPLETED');
create type menu_category as enum ('MAIN_BOX', 'ADD_ON', 'DESSERT');
create type pickup_tier as enum ('COMMISSARY_CURBSIDE', 'VIP_NW_EXPRESS');
create type fulfillment_type as enum ('COMMISSARY_PICKUP', 'ZONE_DELIVERY', 'VIP_NW_PICKUP');
create type payment_status as enum ('PENDING', 'PAID', 'REFUNDED', 'FAILED');
create type kitchen_status as enum ('QUEUED', 'PREPPING', 'IN_OVEN', 'PACKED', 'HANDED_OFF', 'DELIVERED');

create table if not exists drops (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  status drop_status not null default 'WAITLIST',
  drop_opens_at timestamptz not null,
  drop_closes_at timestamptz not null,
  service_date timestamptz not null,
  max_delivery_stops int not null default 15,
  booked_delivery_stops int not null default 0,
  max_vip_home_cars int not null default 5 check (max_vip_home_cars <= 5),
  free_delivery_threshold numeric(10,2) not null default 75.00,
  flat_delivery_fee numeric(10,2) not null default 7.00,
  created_at timestamptz not null default now()
);

create table if not exists menu_items (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null,
  name text not null,
  slug text unique not null,
  description text not null,
  category menu_category not null,
  base_price numeric(10,2) not null,
  protein_grams int not null,
  calories int not null,
  carbs_grams int not null,
  fat_grams int not null,
  servings_per_box int not null default 2,
  vessel_type text not null,
  prep_weights_grams jsonb not null default '{}'::jsonb,
  reheating_instructions text not null,
  image_url text not null,
  is_active boolean not null default true,
  sort_order int not null default 0
);

create table if not exists drop_inventory (
  id uuid primary key default gen_random_uuid(),
  drop_id uuid not null references drops(id) on delete cascade,
  menu_item_id uuid not null references menu_items(id) on delete cascade,
  initial_cap int not null check (initial_cap >= 0),
  reserved_qty int not null default 0 check (reserved_qty >= 0),
  sold_qty int not null default 0 check (sold_qty >= 0),
  price_override numeric(10,2),
  unique (drop_id, menu_item_id)
);

create table if not exists pickup_slots (
  id uuid primary key default gen_random_uuid(),
  drop_id uuid not null references drops(id) on delete cascade,
  tier pickup_tier not null,
  window_start time not null,
  window_end time not null,
  max_capacity int not null check (max_capacity > 0),
  booked_count int not null default 0 check (booked_count >= 0),
  is_hidden boolean not null default false
);

create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone_e164 text unique not null,
  email text not null,
  default_address text,
  postal_code text,
  delivery_zone text,
  total_orders int not null default 0,
  lifetime_value numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists waitlist_subscribers (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers(id) on delete set null,
  phone_e164 text unique not null,
  email text not null,
  preferred_zone text not null default 'NW',
  status text not null default 'ACTIVE',
  last_notified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,
  drop_id uuid not null references drops(id),
  customer_id uuid not null references customers(id),
  pickup_slot_id uuid references pickup_slots(id),
  fulfillment_type fulfillment_type not null,
  payment_status payment_status not null default 'PENDING',
  kitchen_status kitchen_status not null default 'QUEUED',
  payment_intent_id text unique,
  subtotal numeric(10,2) not null,
  delivery_fee numeric(10,2) not null default 0,
  gst_amount numeric(10,2) not null,
  total_paid numeric(10,2) not null,
  total_protein_grams int not null,
  delivery_address text,
  customer_notes text,
  created_at timestamptz not null default now()
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  menu_item_id uuid not null references menu_items(id),
  quantity int not null check (quantity > 0),
  unit_price numeric(10,2) not null,
  selected_modifiers jsonb not null default '{}'::jsonb
);

create table if not exists receipts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references orders(id) on delete cascade,
  receipt_number text unique not null,
  pdf_storage_url text,
  email_sent boolean not null default false,
  sms_sent boolean not null default false,
  generated_at timestamptz not null default now()
);

-- Atomic reservation RPC to prevent Thursday-noon overselling of slots or protein inventory
create or replace function reserve_drop_order(
  p_drop_id uuid,
  p_pickup_slot_id uuid,
  p_fulfillment fulfillment_type,
  p_items jsonb
) returns boolean
language plpgsql
as $$
declare
  v_item jsonb;
  v_updated int;
begin
  -- Lock & validate fulfillment slot or delivery route cap
  if p_fulfillment = 'ZONE_DELIVERY' then
    update drops
      set booked_delivery_stops = booked_delivery_stops + 1
    where id = p_drop_id
      and status = 'LIVE'
      and booked_delivery_stops < max_delivery_stops;
    get diagnostics v_updated = row_count;
    if v_updated = 0 then
      raise exception 'DELIVERY_CAP_REACHED';
    end if;
  else
    update pickup_slots
      set booked_count = booked_count + 1,
          is_hidden = case when tier = 'VIP_NW_EXPRESS' and booked_count + 1 >= max_capacity then true else is_hidden end
    where id = p_pickup_slot_id
      and drop_id = p_drop_id
      and booked_count < max_capacity;
    get diagnostics v_updated = row_count;
    if v_updated = 0 then
      raise exception 'PICKUP_SLOT_FULL';
    end if;
  end if;

  -- Lock & decrement inventory for every requested SKU
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    update drop_inventory
      set sold_qty = sold_qty + (v_item->>'quantity')::int
    where drop_id = p_drop_id
      and menu_item_id = (v_item->>'menu_item_id')::uuid
      and (sold_qty + (v_item->>'quantity')::int) <= initial_cap;
    get diagnostics v_updated = row_count;
    if v_updated = 0 then
      raise exception 'INVENTORY_EXHAUSTED';
    end if;
  end loop;

  return true;
end;
$$;
