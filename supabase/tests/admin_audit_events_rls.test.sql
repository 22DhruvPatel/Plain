begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values ('00000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'admin@example.test', '', now(), '{}', '{}', now(), now());
insert into public.user_profiles (user_id, role_name, business_id, display_name)
values ('00000000-0000-0000-0000-000000000001', 'Administrator', null, 'Synthetic Administrator');
insert into public.admin_audit_events (
  id, administrator_id, action, target_type, target_id, safe_metadata
)
values (
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000001',
  'synthetic_test_read',
  'service_request',
  '00000000-0000-0000-0000-000000000201',
  '{"synthetic": true}'
);

select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.admin_audit_events', 'SELECT'),
  'Administrators have no direct audit-table read grant'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.admin_audit_events', 'INSERT'),
  'Administrators cannot append audit events directly'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.admin_audit_events', 'UPDATE'),
  'Administrators cannot update audit events'
);
select ok(
  not pg_catalog.has_table_privilege('authenticated', 'public.admin_audit_events', 'DELETE'),
  'Administrators cannot delete audit events'
);
select ok(
  not pg_catalog.has_table_privilege('anon', 'public.admin_audit_events', 'SELECT'),
  'anonymous users cannot read audit events'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select throws_ok(
  $$select id from public.admin_audit_events$$,
  '42501',
  null,
  'Administrators must read audit events through the audited operation'
);
select throws_ok(
  $$insert into public.admin_audit_events (administrator_id, action, target_type) values ('00000000-0000-0000-0000-000000000001', 'forged', 'service_request')$$,
  '42501',
  null,
  'Administrators cannot append audit events directly'
);
select throws_ok(
  $$update public.admin_audit_events set action = 'tampered' where id = '00000000-0000-0000-0000-000000000101'$$,
  '42501',
  null,
  'Administrators cannot update audit events'
);
select throws_ok(
  $$delete from public.admin_audit_events where id = '00000000-0000-0000-0000-000000000101'$$,
  '42501',
  null,
  'Administrators cannot delete audit events'
);

reset role;
set local role anon;
select throws_ok(
  $$select id from public.admin_audit_events$$,
  '42501',
  null,
  'anonymous users cannot query audit events'
);

select * from finish();
rollback;
