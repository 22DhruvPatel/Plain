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
  ('00000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'admin@example.test', '', now(), '{}', '{}', now(), now());

insert into public.businesses (id, name, business_type, time_zone)
values
  ('00000000-0000-0000-0000-000000000101', 'Synthetic Business A', 'clinic', 'America/Toronto'),
  ('00000000-0000-0000-0000-000000000102', 'Synthetic Business B', 'law_firm', 'America/Toronto');

insert into public.user_profiles (user_id, role_name, business_id, display_name, technician_tier, dev_verified)
values
  ('00000000-0000-0000-0000-000000000001', 'Customer', '00000000-0000-0000-0000-000000000101', 'Customer A', null, false),
  ('00000000-0000-0000-0000-000000000002', 'Customer', '00000000-0000-0000-0000-000000000102', 'Customer B', null, false),
  ('00000000-0000-0000-0000-000000000003', 'Technician', null, 'Technician A', 'Standard', true),
  ('00000000-0000-0000-0000-000000000004', 'Administrator', null, 'Administrator', null, false);

select ok(
  pg_catalog.has_column_privilege('authenticated', 'public.user_profiles', 'display_name', 'SELECT'),
  'authenticated users can read permitted profile columns'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.user_profiles', 'INSERT'),
  'authenticated users cannot insert profiles directly'
);
select ok(
  not pg_catalog.has_column_privilege('authenticated', 'public.user_profiles', 'technician_tier', 'SELECT'),
  'Technicians cannot select their eligibility tier'
);
select ok(
  not pg_catalog.has_column_privilege('authenticated', 'public.user_profiles', 'dev_verified', 'SELECT'),
  'Technicians cannot select their development verification flag'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select is(
  (select count(*)::integer from public.user_profiles),
  1,
  'users can read only their own profile'
);
select throws_ok(
  $$select technician_tier from public.user_profiles where user_id = '00000000-0000-0000-0000-000000000003'$$,
  '42501',
  null,
  'Technicians cannot read technician_tier'
);
select throws_ok(
  $$select dev_verified from public.user_profiles where user_id = '00000000-0000-0000-0000-000000000003'$$,
  '42501',
  null,
  'Technicians cannot read dev_verified'
);
select throws_ok(
  $$update public.user_profiles set role_name = 'Administrator' where user_id = '00000000-0000-0000-0000-000000000003'$$,
  '42501',
  null,
  'users cannot change their role'
);
select throws_ok(
  $$update public.user_profiles set business_id = '00000000-0000-0000-0000-000000000102' where user_id = '00000000-0000-0000-0000-000000000003'$$,
  '42501',
  null,
  'users cannot change their business association'
);
select throws_ok(
  $$update public.user_profiles set technician_tier = 'Experienced' where user_id = '00000000-0000-0000-0000-000000000003'$$,
  '42501',
  null,
  'Technicians cannot change their eligibility tier'
);
select throws_ok(
  $$update public.user_profiles set dev_verified = false where user_id = '00000000-0000-0000-0000-000000000003'$$,
  '42501',
  null,
  'Technicians cannot change their development verification'
);
update public.user_profiles set display_name = 'Updated Technician'
where user_id = '00000000-0000-0000-0000-000000000003';
select is(
  (select display_name from public.user_profiles where user_id = '00000000-0000-0000-0000-000000000003'),
  'Updated Technician',
  'users can update their own permitted display field'
);
select is(
  (select count(*)::integer from public.user_profiles where user_id = '00000000-0000-0000-0000-000000000001'),
  0,
  'users cannot read another profile'
);

reset role;
set local role anon;
select throws_ok(
  $$select user_id from public.user_profiles$$,
  '42501',
  null,
  'anonymous users cannot query profiles'
);

select * from finish();
rollback;
