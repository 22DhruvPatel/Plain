create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create function private.current_role_name()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select profile.role_name
  from public.user_profiles as profile
  where profile.user_id = (select auth.uid())
$$;

create function private.has_assigned_request_for_business(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_role_name() = 'Technician'
    and exists (
      select 1
      from public.service_requests as request
      where request.business_id = target_business_id
        and request.current_technician_id = (select auth.uid())
    )
$$;

create function private.is_current_assigned_technician(target_request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_role_name() = 'Technician'
    and exists (
      select 1
      from public.service_requests as request
      where request.id = target_request_id
        and request.current_technician_id = (select auth.uid())
    )
$$;

revoke all on function private.current_role_name() from public, anon;
revoke all on function private.has_assigned_request_for_business(uuid) from public, anon;
revoke all on function private.is_current_assigned_technician(uuid) from public, anon;
grant execute on function private.current_role_name() to authenticated;
grant execute on function private.has_assigned_request_for_business(uuid) to authenticated;
grant execute on function private.is_current_assigned_technician(uuid) to authenticated;

revoke all on table
  public.roles,
  public.businesses,
  public.user_profiles
from public, anon, authenticated;

grant select on table public.roles to authenticated;
grant select on table public.businesses to authenticated;
grant select (
  user_id,
  role_name,
  business_id,
  display_name,
  created_at
) on table public.user_profiles to authenticated;
grant update (display_name) on table public.user_profiles to authenticated;

alter table public.roles enable row level security;
alter table public.businesses enable row level security;
alter table public.user_profiles enable row level security;

create policy roles_authenticated_read
  on public.roles
  for select
  to authenticated
  using (true);

create policy businesses_customer_or_assigned_technician_read
  on public.businesses
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.user_profiles as profile
      where profile.user_id = (select auth.uid())
        and profile.role_name = 'Customer'
        and profile.business_id = businesses.id
    )
    or private.has_assigned_request_for_business(businesses.id)
  );

create policy user_profiles_read_self
  on public.user_profiles
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy user_profiles_update_display_name
  on public.user_profiles
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
