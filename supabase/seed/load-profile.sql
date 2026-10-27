\set ON_ERROR_STOP on

\if :{?allow_load_profile_seed}
\else
\echo 'Refusing to seed: pass -v allow_load_profile_seed=true after verifying the staging target.'
do $$ begin raise exception 'Explicit load-profile seed opt-in is required.'; end $$;
\endif

\if :{?load_test_password}
\else
\echo 'Refusing to seed: pass a unique synthetic load_test_password using psql -v.'
do $$ begin raise exception 'A synthetic load-test password is required.'; end $$;
\endif

\if :allow_load_profile_seed
\else
\echo 'Refusing to seed: allow_load_profile_seed must be true.'
do $$ begin raise exception 'Explicit load-profile seed opt-in must be true.'; end $$;
\endif

select length(:'load_test_password') >= 12 as load_password_is_long_enough \gset
\if :load_password_is_long_enough
\else
\echo 'Refusing to seed: synthetic load_test_password must be at least 12 characters.'
do $$ begin raise exception 'The synthetic load-test password must be at least 12 characters.'; end $$;
\endif

select
  not exists (select 1 from auth.users)
  and not exists (select 1 from public.user_profiles)
  and not exists (select 1 from public.businesses)
  and not exists (select 1 from public.service_requests)
  as load_profile_target_is_empty
\gset
\if :load_profile_target_is_empty
\else
\echo 'Refusing to seed: this profile requires an empty Auth, profile, business, and request dataset.'
do $$ begin raise exception 'The load-profile target must have no Auth users, profiles, businesses, or requests.'; end $$;
\endif

do $load_profile_preconditions$
begin
  if (select count(*) from public.roles) <> 3
    or not exists (select 1 from public.roles where role_name = 'Customer')
    or not exists (select 1 from public.roles where role_name = 'Technician')
    or not exists (select 1 from public.roles where role_name = 'Administrator')
    or not exists (select 1 from public.service_catalog where name = 'Network Check' and active) then
    raise exception 'Apply the application migrations and active Network Check catalog entry before seeding.';
  end if;
end;
$load_profile_preconditions$;

begin;

insert into public.businesses (id, name, business_type, time_zone, created_at)
select
  ('10000000-0000-4000-8000-' || lpad(to_hex(series.n), 12, '0'))::uuid,
  'Synthetic Load Business ' || lpad(series.n::text, 4, '0'),
  (array['clinic', 'law_firm', 'tax_clinic', 'other_small_office'])[((series.n - 1) % 4) + 1],
  'America/Toronto',
  now() - make_interval(days => series.n % 90)
from generate_series(1, 500) as series(n);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
select
  ('00000000-0000-4000-8000-' || lpad(to_hex(series.n), 12, '0'))::uuid,
  'authenticated',
  'authenticated',
  case
    when series.n = 1 then 'load-customer@example.test'
    else 'load-user-' || lpad(series.n::text, 4, '0') || '@example.test'
  end,
  case
    when series.n = 1 then extensions.crypt(:'load_test_password', extensions.gen_salt('bf'))
    else ''
  end,
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  now(),
  now()
from generate_series(1, 5000) as series(n);

insert into public.user_profiles (
  user_id, role_name, business_id, display_name, technician_tier, dev_verified
)
select
  ('00000000-0000-4000-8000-' || lpad(to_hex(series.n), 12, '0'))::uuid,
  case
    when series.n <= 500 then 'Customer'
    when series.n < 5000 then 'Technician'
    else 'Administrator'
  end,
  case
    when series.n <= 500 then
      ('10000000-0000-4000-8000-' || lpad(to_hex(series.n), 12, '0'))::uuid
    else null
  end,
  case
    when series.n = 1 then 'Synthetic Load Customer'
    when series.n <= 500 then 'Synthetic Load Customer ' || series.n
    when series.n < 5000 then 'Synthetic Load Technician ' || (series.n - 500)
    else 'Synthetic Load Administrator'
  end,
  case
    when series.n between 501 and 4999 then
      case when series.n % 2 = 0 then 'Experienced' else 'Standard' end
    else null
  end,
  false
from generate_series(1, 5000) as series(n);

insert into public.service_requests (
  id, business_id, customer_id, service_id, need_summary, urgency, status,
  current_technician_id, awaiting_since, created_at, updated_at
)
select
  ('20000000-0000-4000-8000-' || lpad(to_hex(series.n), 12, '0'))::uuid,
  ('10000000-0000-4000-8000-' || lpad(to_hex(((series.n - 1) % 500) + 1), 12, '0'))::uuid,
  ('00000000-0000-4000-8000-' || lpad(to_hex(((series.n - 1) % 500) + 1), 12, '0'))::uuid,
  catalog.id,
  'Synthetic load-profile request ' || series.n,
  (array['Low', 'Normal', 'Urgent'])[((series.n - 1) % 3) + 1],
  case
    when series.n <= 5000 then 'Submitted'
    when series.n <= 10000 then 'Awaiting assignment'
    when series.n <= 20000 then 'Assigned'
    when series.n <= 35000 then 'In progress'
    else 'Completed'
  end,
  case
    when series.n <= 10000 then null
    else ('00000000-0000-4000-8000-' || lpad(to_hex(501 + ((series.n - 10001) % 4499)), 12, '0'))::uuid
  end,
  case
    when series.n between 5001 and 10000 then now() - make_interval(days => series.n % 90)
    else null
  end,
  now() - make_interval(days => series.n % 90) - make_interval(secs => series.n),
  now()
from generate_series(1, 50000) as series(n)
cross join lateral (
  select service.id
  from public.service_catalog as service
  where service.name = 'Network Check' and service.active
  limit 1
) as catalog;

insert into public.request_assignments (
  request_id, technician_id, rule_version,
  candidate_open_request_counts, selected_open_request_count
)
select
  request.id,
  request.current_technician_id,
  'rule v1',
  jsonb_build_array(jsonb_build_object(
    'technician_id', request.current_technician_id,
    'open_requests', 0
  )),
  0
from public.service_requests as request
where request.status in ('Assigned', 'In progress', 'Completed');

insert into public.request_status_history (
  request_id, previous_status, new_status, actor_type, actor_user_id, changed_at
)
select request.id, null, 'Submitted', 'system', null, request.created_at
from public.service_requests as request
union all
select
  request.id,
  'Submitted',
  case when request.status = 'Awaiting assignment' then 'Awaiting assignment' else 'Assigned' end,
  'system',
  null,
  request.created_at + interval '1 second'
from public.service_requests as request
where request.status <> 'Submitted'
union all
select request.id, 'Assigned', 'In progress', 'user', request.current_technician_id,
  request.created_at + interval '2 seconds'
from public.service_requests as request
where request.status in ('In progress', 'Completed')
union all
select request.id, 'In progress', 'Completed', 'user', request.current_technician_id,
  request.created_at + interval '3 seconds'
from public.service_requests as request
where request.status = 'Completed';

do $load_profile_counts$
begin
  if (select count(*) from public.businesses) <> 500
    or (select count(*) from auth.users) <> 5000
    or (select count(*) from public.user_profiles) <> 5000
    or (select count(*) from public.service_requests) <> 50000 then
    raise exception 'Load profile totals did not match 500 businesses, 5000 users, and 50000 requests.';
  end if;
end;
$load_profile_counts$;

commit;

analyze public.businesses, public.user_profiles, public.service_requests;

select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and indexname in (
    'service_requests_business_created_idx',
    'service_requests_assignee_status_created_idx',
    'request_status_history_request_changed_idx'
  )
order by tablename, indexname;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
explain (analyze, buffers)
select id, status, created_at
from public.service_requests
order by created_at desc
limit 10 offset 0;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000001f5', true);
explain (analyze, buffers)
select id, status, created_at
from public.service_requests
order by created_at desc
limit 10 offset 0;
rollback;
