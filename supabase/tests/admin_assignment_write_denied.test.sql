begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('41000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'assignment-admin@example.test', '', now(), '{}', '{}', now(), now()),
  ('41000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'assignment-customer@example.test', '', now(), '{}', '{}', now(), now()),
  ('41000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'assignment-technician-a@example.test', '', now(), '{}', '{}', now(), now()),
  ('41000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'assignment-technician-b@example.test', '', now(), '{}', '{}', now(), now());

insert into public.businesses (id, name, business_type, time_zone)
values ('41000000-0000-0000-0000-000000000101', 'Synthetic Assignment Business', 'clinic', 'America/Toronto');

insert into public.user_profiles (
  user_id, role_name, business_id, display_name, technician_tier, dev_verified
)
values
  ('41000000-0000-0000-0000-000000000001', 'Administrator', null, 'Administrator', null, false),
  ('41000000-0000-0000-0000-000000000002', 'Customer', '41000000-0000-0000-0000-000000000101', 'Customer', null, false),
  ('41000000-0000-0000-0000-000000000003', 'Technician', null, 'Technician A', 'Standard', true),
  ('41000000-0000-0000-0000-000000000004', 'Technician', null, 'Technician B', 'Standard', true);

insert into public.service_requests (
  id, business_id, customer_id, service_id, need_summary, urgency, status, current_technician_id
)
values (
  '41000000-0000-0000-0000-000000000201',
  '41000000-0000-0000-0000-000000000101',
  '41000000-0000-0000-0000-000000000002',
  (select id from public.service_catalog where name = 'Network Check'),
  'Synthetic assigned request',
  'Normal',
  'Assigned',
  '41000000-0000-0000-0000-000000000003'
);

insert into public.request_assignments (
  id, request_id, technician_id, rule_version, candidate_open_request_counts, selected_open_request_count
)
values (
  '41000000-0000-0000-0000-000000000301',
  '41000000-0000-0000-0000-000000000201',
  '41000000-0000-0000-0000-000000000003',
  'rule v1',
  '[{"technician_id":"41000000-0000-0000-0000-000000000003","open_requests":0}]',
  0
);

select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.request_assignments', 'INSERT'),
  'Administrators have no direct assignment insert privilege'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.request_assignments', 'UPDATE'),
  'Administrators have no direct assignment update privilege'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.request_assignments', 'DELETE'),
  'Administrators have no direct assignment delete privilege'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '41000000-0000-0000-0000-000000000001', true);

select lives_ok(
  $$select public.admin_list_service_requests(0, 10)$$,
  'an Administrator can load the audited request queue'
);
select is(
  (public.admin_list_service_requests(0, 10) ->> 'total_count')::integer >= 1,
  true,
  'the Administrator queue includes requests across businesses'
);
select is(
  (public.admin_list_service_requests(0, 10) -> 'requests')
    @> pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'id', '41000000-0000-0000-0000-000000000201',
        'assignment_audit',
        pg_catalog.jsonb_build_object('rule_version', 'rule v1')
      )
    ),
  true,
  'the read-only queue exposes assignment decision audit details for the fixture request'
);
select is(
  (public.admin_list_service_requests(0, 10) #>> '{audit_event,action}'),
  'view_request_queue',
  'queue reads return their safe audit event'
);
select set_config('request.jwt.claim.sub', '41000000-0000-0000-0000-000000000002', true);
select throws_ok(
  $$select public.admin_list_service_requests(0, 10)$$,
  '42501',
  'Administrator access is required.',
  'non-Administrators cannot read the global request queue'
);
select set_config('request.jwt.claim.sub', '41000000-0000-0000-0000-000000000001', true);

select throws_ok(
  $$insert into public.request_assignments (request_id, technician_id, rule_version, candidate_open_request_counts, selected_open_request_count) values ('41000000-0000-0000-0000-000000000201', '41000000-0000-0000-0000-000000000004', 'rule v1', '[]', 0)$$,
  '42501',
  null,
  'Administrators cannot insert a new assignment'
);
select throws_ok(
  $$update public.request_assignments set technician_id = '41000000-0000-0000-0000-000000000004' where id = '41000000-0000-0000-0000-000000000301'$$,
  '42501',
  null,
  'Administrators cannot reassign a request'
);
select throws_ok(
  $$delete from public.request_assignments where id = '41000000-0000-0000-0000-000000000301'$$,
  '42501',
  null,
  'Administrators cannot delete assignment history'
);

reset role;
select ok(
  pg_catalog.has_function_privilege(
    'authenticated',
    'public.admin_list_service_requests(integer,integer)',
    'EXECUTE'
  ),
  'authenticated users can execute the role-checked Administrator queue operation'
);
select ok(
  not pg_catalog.has_function_privilege(
    'anon',
    'public.admin_list_service_requests(integer,integer)',
    'EXECUTE'
  ),
  'anonymous users cannot execute the Administrator queue operation'
);
select ok(
  pg_catalog.has_function_privilege(
    'authenticated',
    'public.admin_list_audit_events(integer,integer)',
    'EXECUTE'
  ),
  'authenticated users can execute the role-checked Administrator audit operation'
);
select ok(
  not pg_catalog.has_function_privilege(
    'anon',
    'public.admin_list_audit_events(integer,integer)',
    'EXECUTE'
  ),
  'anonymous users cannot execute the Administrator audit operation'
);
select is(
  (select technician_id from public.request_assignments where id = '41000000-0000-0000-0000-000000000301'),
  '41000000-0000-0000-0000-000000000003'::uuid,
  'denied write attempts leave the assigned Technician unchanged'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '41000000-0000-0000-0000-000000000001', true);
select lives_ok(
  $$select public.admin_list_audit_events(0, 10)$$,
  'an Administrator can read the paginated audit trail'
);
select is(
  (public.admin_list_audit_events(0, 10) ->> 'total_count')::integer >= 1,
  true,
  'the audit trail includes persisted administrative events'
);

reset role;
select * from finish();
rollback;
