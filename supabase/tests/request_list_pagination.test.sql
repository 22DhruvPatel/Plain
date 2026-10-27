begin;
select plan(5);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values (
  '70000000-0000-4000-8000-000000000001',
  'authenticated',
  'authenticated',
  'request-pagination@example.test',
  '',
  now(),
  '{}',
  '{}',
  now(),
  now()
);

insert into public.businesses (id, name, business_type, time_zone)
values (
  '70000000-0000-4000-8000-000000000002',
  'Synthetic Pagination Business',
  'clinic',
  'America/Toronto'
);

insert into public.user_profiles (user_id, role_name, business_id, display_name)
values (
  '70000000-0000-4000-8000-000000000001',
  'Customer',
  '70000000-0000-4000-8000-000000000002',
  'Pagination Customer'
);

insert into public.service_requests (
  id, business_id, customer_id, service_id, need_summary, urgency, status, created_at, updated_at
)
select
  ('71000000-0000-4000-8000-' || lpad(to_hex(series.n), 12, '0'))::uuid,
  '70000000-0000-4000-8000-000000000002',
  '70000000-0000-4000-8000-000000000001',
  (select id from public.service_catalog where name = 'Network Check'),
  'Synthetic pagination request ' || series.n,
  'Normal',
  'Submitted',
  timestamptz '2026-01-01 00:00:00+00' + make_interval(secs => series.n),
  timestamptz '2026-01-01 00:00:00+00' + make_interval(secs => series.n)
from generate_series(1, 25) as series(n);

set local role authenticated;
select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000001', true);

select is(
  (select count(*)::integer
   from (
     select id
     from public.service_requests
     order by created_at desc
     limit 10 offset 0
   ) as first_page),
  10,
  'the first request page is limited to ten rows'
);

select is(
  (select count(*)::integer
   from (
     select id
     from public.service_requests
     order by created_at desc
     limit 10 offset 10
   ) as second_page),
  10,
  'the second request page is limited to ten rows'
);

select is(
  (select count(*)::integer
   from (
     (select id
      from public.service_requests
      order by created_at desc
      limit 10 offset 0)
     union
     (select id
      from public.service_requests
      order by created_at desc
      limit 10 offset 10)
   ) as two_pages),
  20,
  'the first two pages contain no duplicate requests'
);

select is(
  (select array_agg(page.id order by page.created_at desc)
   from (
     select id, created_at
     from public.service_requests
     order by created_at desc
     limit 10 offset 0
   ) as page),
  array[
    '71000000-0000-4000-8000-000000000019'::uuid,
    '71000000-0000-4000-8000-000000000018'::uuid,
    '71000000-0000-4000-8000-000000000017'::uuid,
    '71000000-0000-4000-8000-000000000016'::uuid,
    '71000000-0000-4000-8000-000000000015'::uuid,
    '71000000-0000-4000-8000-000000000014'::uuid,
    '71000000-0000-4000-8000-000000000013'::uuid,
    '71000000-0000-4000-8000-000000000012'::uuid,
    '71000000-0000-4000-8000-000000000011'::uuid,
    '71000000-0000-4000-8000-000000000010'::uuid
  ]::uuid[],
  'the first page is ordered from newest to oldest'
);

select is(
  (select array_agg(page.id order by page.created_at desc)
   from (
     select id, created_at
     from public.service_requests
     order by created_at desc
     limit 10 offset 10
   ) as page),
  array[
    '71000000-0000-4000-8000-00000000000f'::uuid,
    '71000000-0000-4000-8000-00000000000e'::uuid,
    '71000000-0000-4000-8000-00000000000d'::uuid,
    '71000000-0000-4000-8000-00000000000c'::uuid,
    '71000000-0000-4000-8000-00000000000b'::uuid,
    '71000000-0000-4000-8000-00000000000a'::uuid,
    '71000000-0000-4000-8000-000000000009'::uuid,
    '71000000-0000-4000-8000-000000000008'::uuid,
    '71000000-0000-4000-8000-000000000007'::uuid,
    '71000000-0000-4000-8000-000000000006'::uuid
  ]::uuid[],
  'the second page follows the first page in descending order'
);

select * from finish();
rollback;
