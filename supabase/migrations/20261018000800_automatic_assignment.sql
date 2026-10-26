create function private.match_service_request(target_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.service_requests%rowtype;
  minimum_tier text;
  candidate_row record;
  candidate_ids uuid[] := '{}'::uuid[];
  candidate_counts jsonb := '[]'::jsonb;
  selected_technician_id uuid;
  selected_open_request_count integer;
begin
  select request.*
  into request_row
  from public.service_requests as request
  where request.id = target_request_id
  for update;

  if not found or request_row.status not in ('Submitted', 'Awaiting assignment') then
    return;
  end if;

  select catalog.minimum_technician_tier
  into minimum_tier
  from public.service_catalog as catalog
  where catalog.id = request_row.service_id;

  if not found then
    raise foreign_key_violation using message = 'The request service is unavailable.';
  end if;

  for candidate_row in
    select profile.user_id
    from public.user_profiles as profile
    where profile.role_name = 'Technician'
      and profile.dev_verified
      and (
        minimum_tier = 'Standard'
        or profile.technician_tier = 'Experienced'
      )
    order by profile.user_id
    for update
  loop
    candidate_ids := pg_catalog.array_append(candidate_ids, candidate_row.user_id);
  end loop;

  if pg_catalog.cardinality(candidate_ids) = 0 then
    if request_row.status = 'Submitted' then
      update public.service_requests
      set status = 'Awaiting assignment',
          awaiting_since = pg_catalog.now(),
          updated_at = pg_catalog.now()
      where id = target_request_id;

      insert into public.request_status_history (
        request_id, previous_status, new_status, actor_type, actor_user_id
      )
      values (
        target_request_id, 'Submitted', 'Awaiting assignment', 'system', null
      );
    end if;
    return;
  end if;

  with open_counts as (
    select
      profile.user_id as technician_id,
      pg_catalog.count(request.id)::integer as open_request_count
    from public.user_profiles as profile
    left join public.service_requests as request
      on request.current_technician_id = profile.user_id
      and request.status in ('Assigned', 'In progress')
    where profile.user_id = any(candidate_ids)
    group by profile.user_id
  )
  select pg_catalog.jsonb_agg(
    pg_catalog.jsonb_build_object(
      'technician_id', open_counts.technician_id,
      'open_requests', open_counts.open_request_count
    )
    order by open_counts.technician_id
  )
  into candidate_counts
  from open_counts;

  with open_counts as (
    select
      profile.user_id as technician_id,
      pg_catalog.count(request.id)::integer as open_request_count
    from public.user_profiles as profile
    left join public.service_requests as request
      on request.current_technician_id = profile.user_id
      and request.status in ('Assigned', 'In progress')
    where profile.user_id = any(candidate_ids)
    group by profile.user_id
  )
  select open_counts.technician_id, open_counts.open_request_count
  into selected_technician_id, selected_open_request_count
  from open_counts
  order by open_counts.open_request_count, open_counts.technician_id
  limit 1;

  update public.service_requests
  set status = 'Assigned',
      current_technician_id = selected_technician_id,
      awaiting_since = null,
      updated_at = pg_catalog.now()
  where id = target_request_id;

  insert into public.request_assignments (
    request_id,
    technician_id,
    rule_version,
    candidate_open_request_counts,
    selected_open_request_count
  )
  values (
    target_request_id,
    selected_technician_id,
    'rule v1',
    candidate_counts,
    selected_open_request_count
  );

  insert into public.request_status_history (
    request_id, previous_status, new_status, actor_type, actor_user_id
  )
  values (
    target_request_id, request_row.status, 'Assigned', 'system', null
  );
end;
$$;

revoke all on function private.match_service_request(uuid)
  from public, anon, authenticated;
