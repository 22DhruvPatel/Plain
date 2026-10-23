create table public.service_catalog (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
    check (length(trim(name)) between 1 and 120),
  customer_description text not null
    check (length(trim(customer_description)) between 1 and 500),
  fixed_price_cad_cents integer not null
    check (fixed_price_cad_cents >= 0),
  minimum_technician_tier text not null
    check (minimum_technician_tier in ('Standard', 'Experienced')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);