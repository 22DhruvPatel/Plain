begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('20000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'request-a@example.test', '', now(), '{}', '{}', now(), now()),
  ('20000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'request-b@example.test', '', now(), '{}', '{}', now(), now()),
  ('20000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'request-technician@example.test', '', now(), '{}', '{}', now(), now());

insert into public.businesses (id, name, business_type, time_zone)
values
  ('20000000-0000-0000-0000-000000000101', 'Synthetic Request Business A', 'clinic', 'America/Toronto'),
  ('20000000-0000-0000-0000-000000000102', 'Synthetic Request Business B', 'law_firm', 'America/Vancouver');
insert into public.user_profiles (user_id, role_name, business_id, display_name, technician_tier, dev_verified)
values
  ('20000000-0000-0000-0000-000000000001', 'Customer', '20000000-0000-0000-0000-000000000101', 'Customer A', null, false),
  ('20000000-0000-0000-0000-000000000002', 'Customer', '20000000-0000-0000-0000-000000000102', 'Customer B', null, false),
  ('20000000-0000-0000-0000-000000000003', 'Technician', null, 'Technician', 'Standard', true);

select ok(
  pg_catalog.to_regprocedure('public.create_service_request(uuid,text,text,timestamp without time zone)') is not null,
  'request creation operation is installed'
);
select ok(
  pg_catalog.has_function_privilege(
    'authenticated',
    'public.create_service_request(uuid,text,text,timestamp without time zone)',
    'EXECUTE'
  ),
  'authenticated users can execute request creation'
);
select ok(
  not pg_catalog.has_function_privilege(
    'anon',
    'public.create_service_request(uuid,text,text,timestamp without time zone)',
    'EXECUTE'
  ),
  'anonymous users cannot execute request creation'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000001', true);
select throws_ok(
  $$select public.create_service_request((select id from public.service_catalog where name = 'Network Check'), 'Need', 'Immediate', null)$$,
  '22023',
  'Invalid urgency.',
  'unsupported urgency values are rejected'
);
select throws_ok(
  $$select public.create_service_request((select id from public.service_catalog where name = 'Network Check'), '   ', 'Normal', null)$$,
  '22023',
  'Request description must contain between 1 and 1000 characters.',
  'blank request descriptions are rejected'
);
select throws_ok(
  $$select public.create_service_request('20000000-0000-0000-0000-000000000999', 'Need', 'Normal', null)$$,
  '22023',
  'Service is unavailable.',
  'unknown and inactive services are rejected'
);
select lives_ok(
  $$select public.create_service_request((select id from public.service_catalog where name = 'Network Check'), 'Please check office Wi-Fi coverage.', 'Urgent', timestamp '2026-10-27 09:30:00')$$,
  'a valid request can be submitted with a preferred local time'
);
select is(
  (select count(*)::integer from public.service_requests where business_id = '20000000-0000-0000-0000-000000000101' and status = 'Assigned'),
  1,
  'request ownership comes from the protected profile and eligible requests are assigned'
);
select is(
  (select preferred_time_at from public.service_requests where business_id = '20000000-0000-0000-0000-000000000101'),
  timestamp '2026-10-27 13:30:00' at time zone 'UTC',
  'preferred local time is converted using the business time zone'
);
select is(
  (select count(*)::integer from public.request_status_history where request_id = (select id from public.service_requests where business_id = '20000000-0000-0000-0000-000000000101') and previous_status is null and new_status = 'Submitted' and actor_type = 'system'),
  1,
  'submission appends one initial system history record'
);
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000003', true);
select throws_ok(
  $$select public.create_service_request((select id from public.service_catalog where name = 'Network Check'), 'Forged request', 'Normal', null)$$,
  '42501',
  'Only a Customer can create a service request.',
  'Technicians cannot submit a request'
);
select throws_ok(
  $$insert into public.service_requests (business_id, customer_id, service_id, need_summary, urgency) values ('20000000-0000-0000-0000-000000000101', '20000000-0000-0000-0000-000000000003', (select id from public.service_catalog where name = 'Network Check'), 'Direct request', 'Normal')$$,
  '42501',
  null,
  'users cannot bypass the request operation with a direct insert'
);

reset role;
select is(
  (select count(*)::integer from information_schema.columns where table_schema = 'public' and table_name = 'service_requests' and column_name like '%payment%'),
  0,
  'service requests have no payment fields'
);
set local role anon;
select throws_ok(
  $$select public.create_service_request('20000000-0000-0000-0000-000000000001', 'Anonymous', 'Normal', null)$$,
  '42501',
  null,
  'anonymous users cannot create requests'
);

select * from finish();
rollback;
