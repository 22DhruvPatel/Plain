begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'customer-a@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'customer-b@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'assigned@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'unassigned@example.test', '', now(), '{}', '{}', now(), now());

insert into public.businesses (id, name, business_type, time_zone)
values
  ('00000000-0000-0000-0000-000000000101', 'Synthetic Business A', 'clinic', 'America/Toronto'),
  ('00000000-0000-0000-0000-000000000102', 'Synthetic Business B', 'law_firm', 'America/Toronto');
insert into public.user_profiles (user_id, role_name, business_id, display_name, technician_tier, dev_verified)
values
  ('00000000-0000-0000-0000-000000000001', 'Customer', '00000000-0000-0000-0000-000000000101', 'Customer A', null, false),
  ('00000000-0000-0000-0000-000000000002', 'Customer', '00000000-0000-0000-0000-000000000102', 'Customer B', null, false),
  ('00000000-0000-0000-0000-000000000003', 'Technician', null, 'Assigned Technician', 'Standard', true),
  ('00000000-0000-0000-0000-000000000004', 'Technician', null, 'Unassigned Technician', 'Experienced', true);
insert into public.service_requests (
  id, business_id, customer_id, service_id, need_summary, urgency, status, current_technician_id
)
values
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', (select id from public.service_catalog where name = 'Network Check'), 'Synthetic request A', 'Normal', 'Assigned', '00000000-0000-0000-0000-000000000003'),
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000002', (select id from public.service_catalog where name = 'Network Check'), 'Synthetic request B', 'Normal', 'Submitted', null);
insert into public.request_status_history (
  id, request_id, previous_status, new_status, actor_type, actor_user_id
)
values
  ('00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000201', null, 'Submitted', 'system', null),
  ('00000000-0000-0000-0000-000000000302', '00000000-0000-0000-0000-000000000201', 'Submitted', 'Assigned', 'system', null),
  ('00000000-0000-0000-0000-000000000303', '00000000-0000-0000-0000-000000000202', null, 'Submitted', 'system', null);

select ok(
  pg_catalog.has_column_privilege('authenticated', 'public.request_status_history', 'new_status', 'SELECT'),
  'authenticated users can read permitted status history'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.request_status_history', 'INSERT'),
  'authenticated users cannot append history directly'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.request_status_history', 'UPDATE'),
  'authenticated users cannot update history'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.request_status_history', 'DELETE'),
  'authenticated users cannot delete history'
);
select ok(
  not pg_catalog.has_column_privilege('authenticated', 'public.request_status_history', 'actor_user_id', 'SELECT'),
  'status history does not expose actor identity'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select is(
  (select count(*)::integer from public.request_status_history),
  2,
  'a Customer can read history for their own requests'
);
select throws_ok(
  $$insert into public.request_status_history (request_id, new_status, actor_type) values ('00000000-0000-0000-0000-000000000201', 'Completed', 'system')$$,
  '42501',
  null,
  'Customers cannot append status history'
);
select throws_ok(
  $$update public.request_status_history set new_status = 'Completed' where id = '00000000-0000-0000-0000-000000000302'$$,
  '42501',
  null,
  'status history cannot be edited'
);
select throws_ok(
  $$delete from public.request_status_history where id = '00000000-0000-0000-0000-000000000302'$$,
  '42501',
  null,
  'status history cannot be deleted'
);
select is(
  (select new_status from public.request_status_history where id = '00000000-0000-0000-0000-000000000302'),
  'Assigned',
  'denied history writes leave the audit record unchanged'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select is(
  (select count(*)::integer from public.request_status_history),
  2,
  'the assigned Technician can read assigned request history'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
select is(
  (select count(*)::integer from public.request_status_history),
  0,
  'an unrelated Technician cannot read request history'
);

reset role;
set local role anon;
select throws_ok(
  $$select id from public.request_status_history$$,
  '42501',
  null,
  'anonymous users cannot query status history'
);

select * from finish();
rollback;
