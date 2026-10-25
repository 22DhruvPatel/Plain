begin;
select no_plan();

select ok(
  pg_catalog.has_table_privilege('authenticated', 'public.roles', 'SELECT'),
  'authenticated users can read canonical roles'
);
select ok(
  not pg_catalog.has_table_privilege('anon', 'public.roles', 'SELECT'),
  'anonymous users cannot read roles'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select is(
  (select count(*)::integer from public.roles),
  3,
  'authenticated users can read the three canonical roles'
);
select throws_ok(
  $$insert into public.roles (role_name) values ('Other')$$,
  '42501',
  null,
  'authenticated users cannot insert roles'
);
select throws_ok(
  $$update public.roles set role_name = 'Other' where role_name = 'Customer'$$,
  '42501',
  null,
  'authenticated users cannot update roles'
);
select throws_ok(
  $$delete from public.roles where role_name = 'Customer'$$,
  '42501',
  null,
  'authenticated users cannot delete roles'
);

reset role;
set local role anon;
select throws_ok(
  $$select role_name from public.roles$$,
  '42501',
  null,
  'anonymous users cannot query roles'
);

select * from finish();
rollback;
