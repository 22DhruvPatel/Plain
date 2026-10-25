begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'customer-a@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'customer-b@example.test', '', now(), '{}', '{}', now(), now());

insert into public.businesses (id, name, business_type, time_zone)
values
  ('00000000-0000-0000-0000-000000000101', 'Synthetic Business A', 'clinic', 'America/Toronto'),
  ('00000000-0000-0000-0000-000000000102', 'Synthetic Business B', 'law_firm', 'America/Toronto');
insert into public.user_profiles (user_id, role_name, business_id, display_name)
values
  ('00000000-0000-0000-0000-000000000001', 'Customer', '00000000-0000-0000-0000-000000000101', 'Customer A'),
  ('00000000-0000-0000-0000-000000000002', 'Customer', '00000000-0000-0000-0000-000000000102', 'Customer B');
insert into public.service_requests (
  id, business_id, customer_id, service_id, need_summary, urgency, status
)
values
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', (select id from public.service_catalog where name = 'Network Check'), 'Synthetic A request', 'Normal', 'Submitted'),
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000002', (select id from public.service_catalog where name = 'Network Check'), 'Synthetic B request', 'Urgent', 'Submitted');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);

select is(
  (select count(*)::integer from public.businesses),
  1,
  'Business A cannot enumerate Business B'
);
select is(
  (select count(*)::integer from public.businesses where id = '00000000-0000-0000-0000-000000000102'),
  0,
  'guessing Business B ID returns no row'
);
select is(
  (select count(*)::integer from public.service_requests),
  1,
  'Customer A can list only Business A requests'
);
select is(
  (select count(*)::integer from public.service_requests where id = '00000000-0000-0000-0000-000000000202'),
  0,
  'guessing Business B request ID returns no row'
);

select throws_ok(
  $$insert into public.service_requests (business_id, customer_id, service_id, need_summary, urgency) values ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000001', (select id from public.service_catalog where name = 'Network Check'), 'Cross-business insert', 'Normal')$$,
  '42501',
  null,
  'Customer A cannot create a request for Business B'
);
select throws_ok(
  $$update public.service_requests set need_summary = 'Tampered' where id = '00000000-0000-0000-0000-000000000202'$$,
  '42501',
  null,
  'Customer A cannot update a guessed Business B request'
);
select throws_ok(
  $$delete from public.service_requests where id = '00000000-0000-0000-0000-000000000202'$$,
  '42501',
  null,
  'Customer A cannot delete a guessed Business B request'
);
select throws_ok(
  $$update public.businesses set name = 'Tampered Business' where id = '00000000-0000-0000-0000-000000000102'$$,
  '42501',
  null,
  'Customer A cannot update a guessed Business B'
);
select throws_ok(
  $$delete from public.businesses where id = '00000000-0000-0000-0000-000000000102'$$,
  '42501',
  null,
  'Customer A cannot delete a guessed Business B'
);

reset role;
select is(
  (select name from public.businesses where id = '00000000-0000-0000-0000-000000000102'),
  'Synthetic Business B',
  'denied business write leaves Business B unchanged'
);
select is(
  (select need_summary from public.service_requests where id = '00000000-0000-0000-0000-000000000202'),
  'Synthetic B request',
  'denied request write leaves Business B request unchanged'
);
select is(
  (select status from public.service_requests where id = '00000000-0000-0000-0000-000000000202'),
  'Submitted',
  'denied request write leaves request status unchanged'
);

select * from finish();
rollback;
