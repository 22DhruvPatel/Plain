begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'customer-a@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'customer-b@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'technician@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'admin@example.test', '', now(), '{}', '{}', now(), now());

insert into public.businesses (id, name, business_type, time_zone)
values
  ('00000000-0000-0000-0000-000000000101', 'Synthetic Business A', 'clinic', 'America/Toronto'),
  ('00000000-0000-0000-0000-000000000102', 'Synthetic Business B', 'law_firm', 'America/Toronto');

insert into public.user_profiles (user_id, role_name, business_id, display_name, technician_tier, dev_verified)
values
  ('00000000-0000-0000-0000-000000000001', 'Customer', '00000000-0000-0000-0000-000000000101', 'Customer A', null, false),
  ('00000000-0000-0000-0000-000000000002', 'Customer', '00000000-0000-0000-0000-000000000102', 'Customer B', null, false),
  ('00000000-0000-0000-0000-000000000003', 'Technician', null, 'Technician', 'Standard', true),
  ('00000000-0000-0000-0000-000000000004', 'Administrator', null, 'Administrator', null, false);

insert into public.service_requests (
  id, business_id, customer_id, service_id, need_summary, urgency, status, current_technician_id
)
values
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', (select id from public.service_catalog where name = 'Network Check'), 'Synthetic request A', 'Normal', 'Assigned', '00000000-0000-0000-0000-000000000003'),
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000002', (select id from public.service_catalog where name = 'Network Check'), 'Synthetic request B', 'Urgent', 'Submitted', null);

select ok(
  pg_catalog.has_column_privilege('authenticated', 'public.service_requests', 'status', 'SELECT'),
  'authenticated users can read permitted requests'
);
select ok(
  not pg_catalog.has_table_privilege('anon', 'public.service_requests', 'SELECT'),
  'anonymous users cannot read requests'
);
select ok(
  not pg_catalog.has_column_privilege('authenticated', 'public.service_requests', 'current_technician_id', 'SELECT'),
  'users cannot read internal assignment identity from requests'
);
select ok(
  not pg_catalog.has_column_privilege('authenticated', 'public.service_requests', 'customer_id', 'SELECT'),
  'Technicians cannot read the request owner identity'
);
select ok(
  not pg_catalog.has_column_privilege('authenticated', 'public.service_requests', 'awaiting_since', 'SELECT'),
  'users cannot read internal matching timestamps'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select is(
  (select count(*)::integer from public.service_requests),
  1,
  'a Customer can read requests for their own business'
);
select is(
  (select count(*)::integer from public.service_requests where id = '00000000-0000-0000-0000-000000000202'),
  0,
  'a Customer cannot read another business request by guessed ID'
);
select throws_ok(
  $$insert into public.service_requests (business_id, customer_id, service_id, need_summary, urgency) values ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000001', (select id from public.service_catalog where name = 'Network Check'), 'Injected', 'Normal')$$,
  '42501',
  null,
  'Customers cannot insert requests directly'
);
select throws_ok(
  $$update public.service_requests set status = 'Completed' where id = '00000000-0000-0000-0000-000000000201'$$,
  '42501',
  null,
  'Customers cannot change request status'
);
select throws_ok(
  $$delete from public.service_requests where id = '00000000-0000-0000-0000-000000000201'$$,
  '42501',
  null,
  'Customers cannot delete requests'
);
select is(
  (select status from public.service_requests where id = '00000000-0000-0000-0000-000000000201'),
  'Assigned',
  'a denied status write leaves the request unchanged'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select is(
  (select count(*)::integer from public.service_requests),
  1,
  'a Technician can read only currently assigned requests'
);
select is(
  (select count(*)::integer from public.service_requests where id = '00000000-0000-0000-0000-000000000202'),
  0,
  'a Technician cannot read an unassigned request'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
select is(
  (select count(*)::integer from public.service_requests),
  0,
  'Administrators use the audited request read operation'
);

reset role;
set local role anon;
select throws_ok(
  $$select id from public.service_requests$$,
  '42501',
  null,
  'anonymous users cannot query requests'
);

select * from finish();
rollback;
