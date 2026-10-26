begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('50000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'transition-customer@example.test', '', now(), '{}', '{}', now(), now()),
  ('50000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'transition-assigned@example.test', '', now(), '{}', '{}', now(), now()),
  ('50000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'transition-other@example.test', '', now(), '{}', '{}', now(), now()),
  ('50000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'transition-admin@example.test', '', now(), '{}', '{}', now(), now());

insert into public.businesses (id, name, business_type, time_zone)
values ('50000000-0000-0000-0000-000000000101', 'Synthetic Transition Business', 'clinic', 'America/Toronto');

insert into public.user_profiles (
  user_id, role_name, business_id, display_name, technician_tier, dev_verified
)
values
  ('50000000-0000-0000-0000-000000000001', 'Customer', '50000000-0000-0000-0000-000000000101', 'Transition Customer', null, false),
  ('50000000-0000-0000-0000-000000000002', 'Technician', null, 'Assigned Technician', 'Standard', true),
  ('50000000-0000-0000-0000-000000000003', 'Technician', null, 'Other Technician', 'Standard', true),
  ('50000000-0000-0000-0000-000000000004', 'Administrator', null, 'Transition Administrator', null, false);

insert into public.service_requests (
  id, business_id, customer_id, service_id, need_summary, urgency, status, current_technician_id
)
values (
  '50000000-0000-0000-0000-000000000201',
  '50000000-0000-0000-0000-000000000101',
  '50000000-0000-0000-0000-000000000001',
  (select id from public.service_catalog where name = 'Network Check'),
  'Synthetic status transition request',
  'Normal',
  'Assigned',
  '50000000-0000-0000-0000-000000000002'
);

insert into public.request_assignments (
  id, request_id, technician_id, rule_version, candidate_open_request_counts, selected_open_request_count
)
values (
  '50000000-0000-0000-0000-000000000301',
  '50000000-0000-0000-0000-000000000201',
  '50000000-0000-0000-0000-000000000002',
  'rule v1',
  '[{"technician_id":"50000000-0000-0000-0000-000000000002","open_requests":0}]',
  0
);

insert into public.request_status_history (
  id, request_id, previous_status, new_status, actor_type, actor_user_id
)
values (
  '50000000-0000-0000-0000-000000000401',
  '50000000-0000-0000-0000-000000000201',
  null,
  'Submitted',
  'system',
  null
), (
  '50000000-0000-0000-0000-000000000402',
  '50000000-0000-0000-0000-000000000201',
  'Submitted',
  'Assigned',
  'system',
  null
);

select ok(
  pg_catalog.to_regprocedure('public.transition_service_request(uuid,text)') is not null,
  'the trusted status transition operation is installed'
);
select ok(
  pg_catalog.has_function_privilege('authenticated', 'public.transition_service_request(uuid,text)', 'EXECUTE'),
  'authenticated users can invoke the role-checked operation'
);
select ok(
  not pg_catalog.has_function_privilege('anon', 'public.transition_service_request(uuid,text)', 'EXECUTE'),
  'anonymous users cannot invoke the status transition operation'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '50000000-0000-0000-0000-000000000002', true);

select throws_ok(
  $$select public.transition_service_request('50000000-0000-0000-0000-000000000201', 'Completed')$$,
  'P0001',
  'Request status has changed. Refresh and try again.',
  'out-of-order completion is denied without advancing the request'
);
select is(
  (select status from public.service_requests where id = '50000000-0000-0000-0000-000000000201'),
  'Assigned',
  'a rejected transition leaves the request status unchanged'
);

select is(
  public.transition_service_request('50000000-0000-0000-0000-000000000201', 'In progress'),
  'In progress',
  'the assigned Technician can start work'
);
select is(
  public.transition_service_request('50000000-0000-0000-0000-000000000201', 'In progress'),
  'In progress',
  'retrying the same transition is idempotent'
);
select is(
  public.transition_service_request('50000000-0000-0000-0000-000000000201', 'Completed'),
  'Completed',
  'the assigned Technician can complete work after starting it'
);
select is(
  public.transition_service_request('50000000-0000-0000-0000-000000000201', 'Completed'),
  'Completed',
  'retrying completion is idempotent'
);
select is(
  (select count(*)::integer
   from public.request_status_history
   where request_id = '50000000-0000-0000-0000-000000000201'
     and previous_status = 'Assigned'
     and new_status = 'In progress'
     and actor_type = 'user'),
  1,
  'start-work retry appends exactly one Technician history event'
);
select is(
  (select count(*)::integer
   from public.request_status_history
   where request_id = '50000000-0000-0000-0000-000000000201'
     and previous_status = 'In progress'
     and new_status = 'Completed'
     and actor_type = 'user'),
  1,
  'completion retry appends exactly one Technician history event'
);
select throws_ok(
  $$update public.request_status_history set new_status = 'Assigned' where id = '50000000-0000-0000-0000-000000000402'$$,
  '42501',
  null,
  'Technicians cannot edit status history'
);
select throws_ok(
  $$delete from public.request_status_history where id = '50000000-0000-0000-0000-000000000402'$$,
  '42501',
  null,
  'Technicians cannot delete status history'
);

reset role;
select is(
  (select actor_user_id
   from public.request_status_history
   where request_id = '50000000-0000-0000-0000-000000000201'
     and new_status = 'Completed'),
  '50000000-0000-0000-0000-000000000002'::uuid,
  'history records the authenticated Technician as actor'
);
select is(
  (select changed_at
   from public.request_status_history
   where request_id = '50000000-0000-0000-0000-000000000201'
     and new_status = 'Completed'),
  pg_catalog.transaction_timestamp(),
  'history records the database transition time'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '50000000-0000-0000-0000-000000000003', true);
select throws_ok(
  $$select public.transition_service_request('50000000-0000-0000-0000-000000000201', 'In progress')$$,
  '42501',
  'Only the assigned Technician can update this request.',
  'a Technician assigned to another request is denied'
);
select is(
  (select count(*)::integer from public.service_requests where id = '50000000-0000-0000-0000-000000000201'),
  0,
  'an unrelated Technician cannot read the request'
);

select set_config('request.jwt.claim.sub', '50000000-0000-0000-0000-000000000001', true);
select throws_ok(
  $$select public.transition_service_request('50000000-0000-0000-0000-000000000201', 'In progress')$$,
  '42501',
  'Only the assigned Technician can update this request.',
  'Customers cannot update request status'
);

select set_config('request.jwt.claim.sub', '50000000-0000-0000-0000-000000000004', true);
select throws_ok(
  $$select public.transition_service_request('50000000-0000-0000-0000-000000000201', 'In progress')$$,
  '42501',
  'Only the assigned Technician can update this request.',
  'Administrators cannot update request status'
);

reset role;
select is(
  (select count(*)::integer from public.request_status_history where request_id = '50000000-0000-0000-0000-000000000201'),
  4,
  'only the initial lifecycle entries and two valid transitions remain'
);

select * from finish();
rollback;
