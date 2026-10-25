begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'customer-a@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'customer-b@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'technician-a@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'technician-b@example.test', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000005', 'authenticated', 'authenticated', 'admin@example.test', '', now(), '{}', '{}', now(), now());

insert into public.businesses (id, name, business_type, time_zone)
values
  ('00000000-0000-0000-0000-000000000101', 'Synthetic Business A', 'clinic', 'America/Toronto'),
  ('00000000-0000-0000-0000-000000000102', 'Synthetic Business B', 'law_firm', 'America/Toronto');

insert into public.user_profiles (user_id, role_name, business_id, display_name, technician_tier, dev_verified)
values
  ('00000000-0000-0000-0000-000000000001', 'Customer', '00000000-0000-0000-0000-000000000101', 'Customer A', null, false),
  ('00000000-0000-0000-0000-000000000002', 'Customer', '00000000-0000-0000-0000-000000000102', 'Customer B', null, false),
  ('00000000-0000-0000-0000-000000000003', 'Technician', null, 'Technician A', 'Standard', true),
  ('00000000-0000-0000-0000-000000000004', 'Technician', null, 'Technician B', 'Experienced', true),
  ('00000000-0000-0000-0000-000000000005', 'Administrator', null, 'Administrator', null, false);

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
  '00000000-0000-0000-0000-000000000003'
);

select ok(
  pg_catalog.has_table_privilege('authenticated', 'public.businesses', 'SELECT'),
  'authenticated users can read permitted business context'
);
select ok(
  not pg_catalog.has_table_privilege('anon', 'public.businesses', 'SELECT'),
  'anonymous users cannot read businesses'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select is(
  (select count(*)::integer from public.businesses),
  1,
  'a Customer can read only their own business'
);
select is(
  (select count(*)::integer from public.businesses where id = '00000000-0000-0000-0000-000000000102'),
  0,
  'a Customer cannot read another business by ID'
);
select throws_ok(
  $$insert into public.businesses (name, business_type, time_zone) values ('Injected', 'clinic', 'America/Toronto')$$,
  '42501',
  null,
  'Customers cannot insert businesses directly'
);
select throws_ok(
  $$update public.businesses set name = 'Changed' where id = '00000000-0000-0000-0000-000000000101'$$,
  '42501',
  null,
  'Customers cannot update businesses directly'
);
select throws_ok(
  $$delete from public.businesses where id = '00000000-0000-0000-0000-000000000101'$$,
  '42501',
  null,
  'Customers cannot delete businesses'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select is(
  (select count(*)::integer from public.businesses),
  1,
  'an assigned Technician can read the request business context'
);
select is(
  (select count(*)::integer from public.businesses where id = '00000000-0000-0000-0000-000000000102'),
  0,
  'an assigned Technician cannot read an unrelated business'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
select is(
  (select count(*)::integer from public.businesses),
  0,
  'an unassigned Technician cannot read request business context'
);

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000005', true);
select is(
  (select count(*)::integer from public.businesses),
  0,
  'Administrators use an audited read path, not direct table access'
);

reset role;
set local role anon;
select throws_ok(
  $$select id from public.businesses$$,
  '42501',
  null,
  'anonymous users cannot query businesses'
);

select * from finish();
rollback;
