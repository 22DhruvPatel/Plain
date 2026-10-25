revoke all on table
  public.service_catalog,
  public.service_requests,
  public.request_assignments,
  public.request_status_history,
  public.admin_audit_events
from public, anon, authenticated;

grant select (
  id,
  name,
  customer_description,
  fixed_price_cad_cents,
  active
) on table public.service_catalog to authenticated;
grant select (
  id,
  business_id,
  service_id,
  need_summary,
  urgency,
  preferred_time_at,
  preferred_time_at,
  status,
  created_at,
  updated_at
) on table public.service_requests to authenticated;
grant select (
  id,
  request_id,
  technician_id,
  assigned_at
) on table public.request_assignments to authenticated;
grant select (
  id,
  request_id,
  previous_status,
  new_status,
  actor_type,
  changed_at
) on table public.request_status_history to authenticated;

create index if not exists service_catalog_active_name_idx
  on public.service_catalog (name)
  where active;

alter table public.service_catalog enable row level security;
alter table public.service_requests enable row level security;
alter table public.request_assignments enable row level security;
alter table public.request_status_history enable row level security;
alter table public.admin_audit_events enable row level security;

create policy service_catalog_authenticated_active_read
  on public.service_catalog
  for select
  to authenticated
  using (active);

create policy service_requests_customer_or_assigned_technician_read
  on public.service_requests
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.user_profiles as profile
      where profile.user_id = (select auth.uid())
        and profile.role_name = 'Customer'
        and profile.business_id = service_requests.business_id
    )
    or (
      current_technician_id = (select auth.uid())
      and private.current_role_name() = 'Technician'
    )
  );

create policy request_assignments_assigned_technician_read
  on public.request_assignments
  for select
  to authenticated
  using (private.is_current_assigned_technician(request_id));

create policy request_status_history_customer_or_assigned_technician_read
  on public.request_status_history
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.service_requests as request
      where request.id = request_status_history.request_id
    )
  );
