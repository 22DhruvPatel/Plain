create table public.roles (
  role_name text primary key
    check (role_name in ('Customer', 'Technician', 'Administrator'))
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  business_type text not null
    check (business_type in ('clinic', 'law_firm', 'tax_clinic', 'other_small_office')),
  time_zone text not null,
  created_at timestamptz not null default now()
);

create table public.user_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role_name text not null references public.roles (role_name),
  business_id uuid unique references public.businesses (id),
  display_name text not null check (length(trim(display_name)) between 1 and 120),
  technician_tier text check (technician_tier in ('Standard', 'Experienced')),
  dev_verified boolean not null default false,
  created_at timestamptz not null default now(),
  constraint user_profiles_role_shape check (
    (role_name = 'Customer'
      and business_id is not null
      and technician_tier is null
      and dev_verified = false)
    or
    (role_name = 'Technician'
      and business_id is null
      and technician_tier is not null)
    or
    (role_name = 'Administrator'
      and business_id is null
      and technician_tier is null
      and dev_verified = false)
  )
);