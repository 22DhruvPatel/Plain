create function public.admin_list_service_requests(
  p_page integer default 0,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  authenticated_user_id uuid := auth.uid();
  total_requests integer;
  aged_awaiting_count integer;
  alert_threshold_minutes integer;
  audit_record public.admin_audit_events%rowtype;
  request_rows jsonb;
begin
  if authenticated_user_id is null
    or private.current_role_name() is distinct from 'Administrator' then
    raise insufficient_privilege using message = 'Administrator access is required.';
  end if;

  if p_page is null or p_page < 0 or p_page_size is null or p_page_size not between 1 and 50 then
    raise invalid_parameter_value using message = 'Invalid request queue page.';
  end if;

  select settings.awaiting_assignment_alert_threshold_minutes
  into alert_threshold_minutes
  from private.workflow_settings as settings
  where settings.singleton;

  if not found then
    raise exception using message = 'The request queue settings are unavailable.';
  end if;

  insert into public.admin_audit_events (
    administrator_id, action, target_type, target_id, safe_metadata
  )
  values (
    authenticated_user_id,
    'view_request_queue',
    'service_request_queue',
    null,
    pg_catalog.jsonb_build_object('page', p_page, 'page_size', p_page_size)
  )
  returning * into audit_record;

  select pg_catalog.count(*)::integer
  into total_requests
  from public.service_requests as request;

  select pg_catalog.count(*)::integer
  into aged_awaiting_count
  from public.service_requests as request
  where request.status = 'Awaiting assignment'
    and request.awaiting_since <= pg_catalog.now()
      - pg_catalog.make_interval(mins => alert_threshold_minutes);

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', request.id,
        'status', request.status,
        'urgency', request.urgency,
        'created_at', request.created_at,
        'awaiting_since', request.awaiting_since,
        'aged_awaiting',
          request.status = 'Awaiting assignment'
          and request.awaiting_since <= pg_catalog.now()
            - pg_catalog.make_interval(mins => alert_threshold_minutes),
        'business_name', business.name,
        'service_name', catalog.name,
        'technician_name', technician.display_name,
        'assignment_audit', (
          select pg_catalog.jsonb_build_object(
            'assigned_at', assignment.assigned_at,
            'rule_version', assignment.rule_version,
            'candidate_open_request_counts', assignment.candidate_open_request_counts,
            'selected_open_request_count', assignment.selected_open_request_count
          )
          from public.request_assignments as assignment
          where assignment.request_id = request.id
        ),
        'status_history', (
          select coalesce(
            pg_catalog.jsonb_agg(
              pg_catalog.jsonb_build_object(
                'previous_status', history.previous_status,
                'new_status', history.new_status,
                'actor_type', history.actor_type,
                'changed_at', history.changed_at
              )
              order by history.changed_at
            ),
            '[]'::jsonb
          )
          from public.request_status_history as history
          where history.request_id = request.id
        )
      )
      order by request.created_at desc, request.id
    ),
    '[]'::jsonb
  )
  into request_rows
  from (
    select request.*
    from public.service_requests as request
    order by request.created_at desc, request.id
    limit p_page_size
    offset p_page * p_page_size
  ) as request
  join public.businesses as business on business.id = request.business_id
  join public.service_catalog as catalog on catalog.id = request.service_id
  left join public.user_profiles as technician
    on technician.user_id = request.current_technician_id;

  return pg_catalog.jsonb_build_object(
    'requests', request_rows,
    'total_count', total_requests,
    'page', p_page,
    'page_size', p_page_size,
    'awaiting_assignment_alert_threshold_minutes', alert_threshold_minutes,
    'aged_awaiting_count', aged_awaiting_count,
    'audit_event', pg_catalog.jsonb_build_object(
      'id', audit_record.id,
      'action', audit_record.action,
      'created_at', audit_record.created_at
    )
  );
end;
$$;

revoke all on function public.admin_list_service_requests(integer, integer)
  from public, anon;
grant execute on function public.admin_list_service_requests(integer, integer)
  to authenticated;

create function public.admin_list_audit_events(
  p_page integer default 0,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  authenticated_user_id uuid := auth.uid();
  total_events integer;
  audit_record public.admin_audit_events%rowtype;
  event_rows jsonb;
begin
  if authenticated_user_id is null
    or private.current_role_name() is distinct from 'Administrator' then
    raise insufficient_privilege using message = 'Administrator access is required.';
  end if;

  if p_page is null or p_page < 0 or p_page_size is null or p_page_size not between 1 and 50 then
    raise invalid_parameter_value using message = 'Invalid audit event page.';
  end if;

  insert into public.admin_audit_events (
    administrator_id, action, target_type, target_id, safe_metadata
  )
  values (
    authenticated_user_id,
    'view_admin_audit_events',
    'admin_audit_events',
    null,
    pg_catalog.jsonb_build_object('page', p_page, 'page_size', p_page_size)
  )
  returning * into audit_record;

  select pg_catalog.count(*)::integer
  into total_events
  from public.admin_audit_events as event;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', event.id,
        'action', event.action,
        'target_type', event.target_type,
        'target_id', event.target_id,
        'safe_metadata', event.safe_metadata,
        'created_at', event.created_at
      )
      order by event.created_at desc, event.id
    ),
    '[]'::jsonb
  )
  into event_rows
  from (
    select event.*
    from public.admin_audit_events as event
    order by event.created_at desc, event.id
    limit p_page_size
    offset p_page * p_page_size
  ) as event;

  return pg_catalog.jsonb_build_object(
    'events', event_rows,
    'total_count', total_events,
    'page', p_page,
    'page_size', p_page_size,
    'audit_event_id', audit_record.id
  );
end;
$$;

revoke all on function public.admin_list_audit_events(integer, integer)
  from public, anon;
grant execute on function public.admin_list_audit_events(integer, integer)
  to authenticated;
