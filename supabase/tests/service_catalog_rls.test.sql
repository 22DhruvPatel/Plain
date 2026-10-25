begin;
select no_plan();

select ok(
  pg_catalog.has_column_privilege('authenticated', 'public.service_catalog', 'name', 'SELECT'),
  'authenticated users can read service offerings'
);
select ok(
  not pg_catalog.has_table_privilege('anon', 'public.service_catalog', 'SELECT'),
  'anonymous users cannot read service offerings'
);
select ok(
  not pg_catalog.has_column_privilege(
    'authenticated',
    'public.service_catalog',
    'minimum_technician_tier',
    'SELECT'
  ),
  'authenticated users cannot read internal eligibility tiers'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select ok(
  (select count(*) > 0 from public.service_catalog where active),
  'authenticated users can read active customer-facing offerings'
);
select throws_ok(
  $$select minimum_technician_tier from public.service_catalog limit 1$$,
  '42501',
  null,
  'authenticated users cannot select internal eligibility tiers'
);
select throws_ok(
  $$insert into public.service_catalog (name, customer_description, fixed_price_cad_cents, minimum_technician_tier) values ('Test', 'Test', 100, 'Standard')$$,
  '42501',
  null,
  'authenticated users cannot insert offerings'
);
select throws_ok(
  $$update public.service_catalog set fixed_price_cad_cents = 1 where name = 'Network Check'$$,
  '42501',
  null,
  'authenticated users cannot change prices'
);
select throws_ok(
  $$delete from public.service_catalog where name = 'Network Check'$$,
  '42501',
  null,
  'authenticated users cannot delete offerings'
);

reset role;
set local role anon;
select throws_ok(
  $$select id from public.service_catalog$$,
  '42501',
  null,
  'anonymous users cannot query offerings'
);

select * from finish();
rollback;
