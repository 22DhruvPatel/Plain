create function public.create_customer_business(
  p_business_name text,
  p_business_type text,
  p_time_zone text,
  p_display_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  authenticated_user_id uuid := auth.uid();
  created_business_id uuid;
begin
  if authenticated_user_id is null then
    raise insufficient_privilege using message = 'Authentication is required.';
  end if;

  if exists (
    select 1
    from public.user_profiles as profile
    where profile.user_id = authenticated_user_id
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'A customer profile already exists for this account.';
  end if;

  if p_business_type not in ('clinic', 'law_firm', 'tax_clinic', 'other_small_office') then
    raise invalid_parameter_value using message = 'Invalid business type.';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_timezone_names where name = p_time_zone
  ) then
    raise invalid_parameter_value using message = 'Invalid business time zone.';
  end if;

  if p_business_name is null
    or pg_catalog.length(pg_catalog.btrim(p_business_name)) not between 1 and 160 then
    raise invalid_parameter_value using message = 'Business name must contain between 1 and 160 characters.';
  end if;

  if p_display_name is null
    or pg_catalog.length(pg_catalog.btrim(p_display_name)) not between 1 and 120 then
    raise invalid_parameter_value using message = 'Your name must contain between 1 and 120 characters.';
  end if;

  insert into public.businesses (name, business_type, time_zone)
  values (
    pg_catalog.btrim(p_business_name),
    p_business_type,
    p_time_zone
  )
  returning id into created_business_id;

  insert into public.user_profiles (
    user_id,
    role_name,
    business_id,
    display_name
  )
  values (
    authenticated_user_id,
    'Customer',
    created_business_id,
    pg_catalog.btrim(p_display_name)
  );

  return created_business_id;
end;
$$;

revoke all on function public.create_customer_business(text, text, text, text)
  from public, anon;
grant execute on function public.create_customer_business(text, text, text, text)
  to authenticated;
