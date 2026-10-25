create function public.create_service_request(
  p_service_id uuid,
  p_need_summary text,
  p_urgency text,
  p_preferred_local_time timestamp without time zone default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  authenticated_user_id uuid := auth.uid();
  customer_business_id uuid;
  customer_time_zone text;
  request_service_id uuid;
  created_request_id uuid;
begin
  if authenticated_user_id is null then
    raise insufficient_privilege using message = 'Authentication is required.';
  end if;

  select profile.business_id, business.time_zone
  into customer_business_id, customer_time_zone
  from public.user_profiles as profile
  join public.businesses as business on business.id = profile.business_id
  where profile.user_id = authenticated_user_id
    and profile.role_name = 'Customer';

  if customer_business_id is null then
    raise insufficient_privilege using message = 'Only a Customer can create a service request.';
  end if;

  if p_need_summary is null
    or pg_catalog.length(pg_catalog.btrim(p_need_summary)) not between 1 and 1000 then
    raise invalid_parameter_value using
      message = 'Request description must contain between 1 and 1000 characters.';
  end if;

  if p_urgency is null or p_urgency not in ('Low', 'Normal', 'Urgent') then
    raise invalid_parameter_value using message = 'Invalid urgency.';
  end if;

  select catalog.id
  into request_service_id
  from public.service_catalog as catalog
  where catalog.id = p_service_id
    and catalog.active;

  if request_service_id is null then
    raise invalid_parameter_value using message = 'Service is unavailable.';
  end if;

  insert into public.service_requests (
    business_id,
    customer_id,
    service_id,
    need_summary,
    urgency,
    preferred_time_at
  )
  values (
    customer_business_id,
    authenticated_user_id,
    request_service_id,
    pg_catalog.btrim(p_need_summary),
    p_urgency,
    case
      when p_preferred_local_time is null then null
      else p_preferred_local_time at time zone customer_time_zone
    end
  )
  returning id into created_request_id;

  insert into public.request_status_history (
    request_id,
    previous_status,
    new_status,
    actor_type,
    actor_user_id
  )
  values (
    created_request_id,
    null,
    'Submitted',
    'system',
    null
  );

  return created_request_id;
end;
$$;

revoke all on function public.create_service_request(uuid, text, text, timestamp without time zone)
  from public, anon;
grant execute on function public.create_service_request(uuid, text, text, timestamp without time zone)
  to authenticated;
