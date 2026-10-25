begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'customer@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'assigned@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'unassigned@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'admin@example.test', '', now(), '{}', '{}', now(), now());

insert into public.businesses (id, name, business_type, time_zone)
values ('00000000-0000-0000-0000-000000000101', 'Synthetic Business A', 'clinic', 'America/Toronto');
insert into public.user_profiles (user_id, role_name, business_id, display_name, technician_tier, dev_verified)
values
  ('00000000-0000-0000-0000-000000000001', 'Customer', '00000000-0000-0000-0000-000000000101', 'Customer', null, false),
  ('00000000-0000-0000-0000-000000000002', 'Technician', null, 'Assigned', 'Standard', true),
  ('00000000-0000-0000-0000-000000000003', 'Technician', null, 'Unassigned', 'Experienced', true),
  ('00000000-0000-0000-0000-000000000004', 'Administrator', null, 'Administrator', null, false);
insert into public.service_requests (
  id, business_id, customer_id, service_id, need_summary, urgency, status, current_technician_id
)
values (
  '00000000-0000-0000-0000-000000000201',
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000001',
  (select id from public.service_catalog where name = 'Network Check'),
  'Synthetic assigned request',
  'Normal',
  'Assigned',
  '00000000-0000-0000-0000-000000000002'
);
insert into public.request_assignments (
  id, request_id, technician_id, rule_version, candidate_open_request_counts, selected_open_request_count
)
values (
  '00000000-0000-0000-0000-000000000301',
  '00000000-0000-0000-0000-000000000201',
  '00000000-0000-0000-0000-000000000002',
  'rule v1',
  '[{"technician_id":"00000000-0000-0000-0000-000000000002","open_requests":0}]',
  0
);

select ok(
  pg_catalog.has_column_privilege('authenticated', 'public.request_assignments', 'technician_id', 'SELECT'),
  'authenticated users can read permitted assignment details'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.request_assignments', 'INSERT'),
  'authenticated users cannot insert assignment records'
);
select ok(
  not pg_catalog.has_column_privilege('authenticated', 'public.request_assignments', 'candidate_open_request_counts', 'SELECT'),
  'Technicians cannot read candidate matching internals'
);
select ok(
  not pg_catalog.has_column_privilege('authenticated', 'public.request_assignments', 'rule_version', 'SELECT'),
  'Technicians cannot read assignment rule internals'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
select is(
  (select count(*)::integer from public.request_assignments),
  1,
  'a Technician can read their own current assignment'
);
select throws_ok(
  $$insert into public.request_assignments (request_id, technician_id, rule_version, candidate_open_request_counts, selected_open_request_count) values ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000002', 'rule v1', '[]', 0)$$,
  '42501',
  null,
  'Technicians cannot insert assignments'
);
select throws_ok(
  $$update public.request_assignments set technician_id = '00000000-0000-0000-0000-000000000003' where id = '00000000-0000-0000-0000-000000000301'$$,
  '42501',
  null,
  'Technicians cannot reassign requests'
);
select throws_ok(
  $$delete from public.request_assignments where id = '00000000-0000-0000-0000-000000000301'$$,
  '42501',
  null,
  'Technicians cannot delete assignment history'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select is(
  (select count(*)::integer from public.request_assignments),
  0,
  'an unassigned Technician cannot read another assignment'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
select is(
  (select count(*)::integer from public.request_assignments),
  0,
  'Administrators have no direct assignment read path'
);
select throws_ok(
  $$insert into public.request_assignments (request_id, technician_id, rule_version, candidate_open_request_counts, selected_open_request_count) values ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000003', 'rule v1', '[]', 0)$$,
  '42501',
  null,
  'Administrators cannot insert assignments'
);
select throws_ok(
  $$update public.request_assignments set technician_id = '00000000-0000-0000-0000-000000000003' where id = '00000000-0000-0000-0000-000000000301'$$,
  '42501',
  null,
  'Administrators cannot update assignments'
);
select throws_ok(
  $$delete from public.request_assignments where id = '00000000-0000-0000-0000-000000000301'$$,
  '42501',
  null,
  'Administrators cannot delete assignments'
);

reset role;
set local role anon;
select throws_ok(
  $$select id from public.request_assignments$$,
  '42501',
  null,
  'anonymous users cannot query assignments'
);

select * from finish();
rollback;
