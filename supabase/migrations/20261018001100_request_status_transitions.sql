create function public.transition_service_request(
  p_request_id uuid,
  p_target_status text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  authenticated_user_id uuid := auth.uid();
  request_row public.service_requests%rowtype;
begin
  if authenticated_user_id is null
    or private.current_role_name() is distinct from 'Technician' then
    raise insufficient_privilege using
      message = 'Only the assigned Technician can update this request.';
  end if;

  if p_target_status is null or p_target_status not in ('In progress', 'Completed') then
    raise invalid_parameter_value using message = 'Invalid request status transition.';
  end if;

  select request.*
  into request_row
  from public.service_requests as request
  where request.id = p_request_id
    and request.current_technician_id = authenticated_user_id
  for update;

  if not found then
    raise insufficient_privilege using
      message = 'Only the assigned Technician can update this request.';
  end if;

  if request_row.status = p_target_status then
    return request_row.status;
  end if;

  if not (
    (request_row.status = 'Assigned' and p_target_status = 'In progress')
    or (request_row.status = 'In progress' and p_target_status = 'Completed')
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'Request status has changed. Refresh and try again.';
  end if;

  update public.service_requests
  set status = p_target_status,
      updated_at = pg_catalog.now()
  where id = request_row.id;

  insert into public.request_status_history (
    request_id,
    previous_status,
    new_status,
    actor_type,
    actor_user_id
  )
  values (
    request_row.id,
    request_row.status,
    p_target_status,
    'user',
    authenticated_user_id
  );

  return p_target_status;
end;
$$;

revoke all on function public.transition_service_request(uuid, text)
  from public, anon;
grant execute on function public.transition_service_request(uuid, text)
  to authenticated;
