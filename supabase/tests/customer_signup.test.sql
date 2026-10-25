begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'signup-a@example.test', '', now(), '{}', '{}', now(), now()),
  ('10000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'signup-b@example.test', '', now(), '{}', '{}', now(), now());

select ok(
  pg_catalog.to_regprocedure('public.create_customer_business(text,text,text,text)') is not null,
  'customer signup operation is installed'
);

select ok(
  not pg_catalog.has_function_privilege(
    'anon',
    'public.create_customer_business(text,text,text,text)',
    'EXECUTE'
  ),
  'anonymous users cannot execute customer signup'
);
select ok(
  pg_catalog.has_function_privilege(
    'authenticated',
    'public.create_customer_business(text,text,text,text)',
    'EXECUTE'
  ),
  'authenticated users can execute customer signup'
);
select ok(
  pg_catalog.to_regprocedure('public.create_customer_business(text,text,text,text,text)') is null,
  'there is no signup overload accepting a browser-supplied role'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select lives_ok(
  $$select public.create_customer_business('Synthetic Business A', 'clinic', 'America/Toronto', 'Customer A')$$,
  'signup creates a business and profile for the authenticated user'
);
select is(
  (select count(*)::integer from public.user_profiles where user_id = '10000000-0000-0000-0000-000000000001' and role_name = 'Customer'),
  1,
  'signup assigns the canonical Customer role'
);
select is(
  (select count(*)::integer from public.businesses where id = (select business_id from public.user_profiles where user_id = '10000000-0000-0000-0000-000000000001')),
  1,
  'signup links exactly one newly created business to the Customer'
);
select throws_ok(
  $$select public.create_customer_business('Another Business', 'clinic', 'America/Toronto', 'Customer A')$$,
  'P0001',
  'A customer profile already exists for this account.',
  'an existing account cannot create a second business profile'
);
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
select throws_ok(
  $$select public.create_customer_business('Invalid Business', 'not_a_business_type', 'America/Toronto', 'Customer B')$$,
  '22023',
  'Invalid business type.',
  'invalid business types are rejected'
);
select is(
  (select count(*)::integer from public.businesses where name = 'Invalid Business'),
  0,
  'failed signup does not leave a partial business row'
);

select throws_ok(
  $$select public.create_customer_business('Invalid Timezone Business', 'clinic', 'Not/A_Timezone', 'Customer B')$$,
  '22023',
  'Invalid business time zone.',
  'invalid time zones are rejected'
);
select is(
  (select count(*)::integer from public.user_profiles where user_id = '10000000-0000-0000-0000-000000000002'),
  0,
  'failed signup leaves no profile for the account'
);

reset role;
set local role anon;
select throws_ok(
  $$select public.create_customer_business('Anonymous Business', 'clinic', 'America/Toronto', 'Anonymous')$$,
  '42501',
  null,
  'anonymous users cannot create a business'
);

select * from finish();
rollback;
