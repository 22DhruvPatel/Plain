begin;
select no_plan();

update public.user_profiles
set dev_verified = false
where role_name = 'Technician'
  and dev_verified;

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('40000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'matching-customer@example.test', '', now(), '{}', '{}', now(), now()),
  ('40000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'matching-standard-a@example.test', '', now(), '{}', '{}', now(), now()),
  ('40000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'matching-standard-b@example.test', '', now(), '{}', '{}', now(), now()),
  ('40000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'matching-experienced@example.test', '', now(), '{}', '{}', now(), now());

insert into public.businesses (id, name, business_type, time_zone)
values ('40000000-0000-0000-0000-000000000101', 'Synthetic Matching Business', 'clinic', 'America/Toronto');

insert into public.user_profiles (
  user_id, role_name, business_id, display_name, technician_tier, dev_verified
)
values
  ('40000000-0000-0000-0000-000000000001', 'Customer', '40000000-0000-0000-0000-000000000101', 'Matching Customer', null, false),
  ('40000000-0000-0000-0000-000000000002', 'Technician', null, 'Standard A', 'Standard', true),
  ('40000000-0000-0000-0000-000000000003', 'Technician', null, 'Standard B', 'Standard', true);

set local role authenticated;
select set_config('request.jwt.claim.sub', '40000000-0000-0000-0000-000000000001', true);

select lives_ok(
  $$select public.create_service_request((select id from public.service_catalog where name = 'Network Check'), 'Concurrent request one', 'Normal', null)$$,
  'the first submitted request is atomically matched'
);
select lives_ok(
  $$select public.create_service_request((select id from public.service_catalog where name = 'Network Check'), 'Concurrent request two', 'Normal', null)$$,
  'the next submitted request observes the committed assignment count'
);

reset role;

select is(
  (select count(*)::integer
   from public.service_requests
   where customer_id = '40000000-0000-0000-0000-000000000001'
     and status = 'Assigned'),
  2,
  'each matching request has one assigned status'
);
select is(
  (select count(*)::integer
   from public.request_assignments assignment
   join public.service_requests request on request.id = assignment.request_id
   where request.customer_id = '40000000-0000-0000-0000-000000000001'),
  2,
  'no request is assigned more than once'
);
select is(
  (select count(distinct technician_id)::integer
   from public.request_assignments assignment
   join public.service_requests request on request.id = assignment.request_id
   where request.customer_id = '40000000-0000-0000-0000-000000000001'),
  2,
  'the second assignment uses the refreshed count instead of stale counts'
);
select is(
  (select count(*)::integer
   from public.request_assignments as assignment
   join public.service_requests as request on request.id = assignment.request_id
   where request.customer_id = '40000000-0000-0000-0000-000000000001'
     and assignment.rule_version = 'rule v1'
     and jsonb_array_length(assignment.candidate_open_request_counts) = 2
     and assignment.selected_open_request_count >= 0),
  2,
  'each decision records rule v1 and counts for all eligible candidates'
);
select is(
  (select pg_catalog.sum((candidate.value ->> 'open_requests')::integer)::integer
   from public.request_assignments as assignment
   cross join lateral pg_catalog.jsonb_array_elements(assignment.candidate_open_request_counts) as candidate(value)
   where assignment.request_id in (
     select request.id
     from public.service_requests as request
     where request.customer_id = '40000000-0000-0000-0000-000000000001'
   )),
  1,
  'the candidate-count snapshots include the first committed assignment when matching the next request'
);
select is(
  (select count(*)::integer
   from public.request_status_history history
   join public.service_requests request on request.id = history.request_id
   where request.customer_id = '40000000-0000-0000-0000-000000000001'
     and history.previous_status = 'Submitted'
     and history.new_status = 'Assigned'
     and history.actor_type = 'system'),
  2,
  'assignment appends one system status transition per request'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '40000000-0000-0000-0000-000000000001', true);
select lives_ok(
  $$select public.create_service_request((select id from public.service_catalog where name = 'Account and Password Recovery'), 'Higher-tier request', 'Normal', null)$$,
  'a higher-tier request can be submitted when no Experienced Technician is eligible'
);
select is(
  (select status
   from public.service_requests
   where need_summary = 'Higher-tier request'),
  'Awaiting assignment',
  'a request with no eligible Technician enters Awaiting assignment'
);
reset role;

insert into public.user_profiles (
  user_id, role_name, business_id, display_name, technician_tier, dev_verified
)
values (
  '40000000-0000-0000-0000-000000000004',
  'Technician',
  null,
  'Experienced Technician',
  'Experienced',
  true
);

select is(
  (select status
   from public.service_requests
   where customer_id = '40000000-0000-0000-0000-000000000001'
     and need_summary = 'Higher-tier request'),
  'Assigned',
  'adding an eligible Technician automatically retries the waiting request'
);
select is(
  (select count(*)::integer
   from public.request_status_history as history
   join public.service_requests as request on request.id = history.request_id
   where request.customer_id = '40000000-0000-0000-0000-000000000001'
     and request.need_summary = 'Higher-tier request'
     and history.previous_status = 'Awaiting assignment'
     and history.new_status = 'Assigned'),
  1,
  'automatic retry appends exactly one assignment status transition'
);

select * from finish();
rollback;
