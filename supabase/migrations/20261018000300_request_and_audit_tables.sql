create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id),
  customer_id uuid not null references public.user_profiles (user_id),
  service_id uuid not null references public.service_catalog (id),
  need_summary text not null
    check (length(trim(need_summary)) between 1 and 1000),
  urgency text not null
    check (urgency in ('Low', 'Normal', 'Urgent')),
  preferred_time_at timestamptz,
  status text not null default 'Submitted'
    check (status in ('Submitted', 'Awaiting assignment', 'Assigned', 'In progress', 'Completed')),
  current_technician_id uuid references public.user_profiles (user_id),
  awaiting_since timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint service_requests_assignment_state_check check (
    (status in ('Submitted', 'Awaiting assignment') and current_technician_id is null)
    or
    (status in ('Assigned', 'In progress', 'Completed') and current_technician_id is not null)
  ),
  constraint service_requests_awaiting_since_check check (
    (status = 'Awaiting assignment' and awaiting_since is not null)
    or (status <> 'Awaiting assignment' and awaiting_since is null)
  )
);

create table public.request_assignments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.service_requests (id),
  technician_id uuid not null references public.user_profiles (user_id),
  assigned_at timestamptz not null default now(),
  rule_version text not null check (rule_version = 'rule v1'),
  candidate_open_request_counts jsonb not null
    check (jsonb_typeof(candidate_open_request_counts) = 'array'),
  selected_open_request_count integer not null
    check (selected_open_request_count >= 0)
);

create table public.request_status_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id),
  previous_status text
    check (previous_status is null or previous_status in ('Submitted', 'Awaiting assignment', 'Assigned', 'In progress', 'Completed')),
  new_status text not null
    check (new_status in ('Submitted', 'Awaiting assignment', 'Assigned', 'In progress', 'Completed')),
  actor_type text not null check (actor_type in ('user', 'system')),
  actor_user_id uuid references public.user_profiles (user_id),
  changed_at timestamptz not null default now(),
  constraint request_status_history_actor_check check (
    (actor_type = 'user' and actor_user_id is not null)
    or (actor_type = 'system' and actor_user_id is null)
  )
);

create table public.admin_audit_events (
  id uuid primary key default gen_random_uuid(),
  administrator_id uuid not null references public.user_profiles (user_id),
  action text not null check (length(trim(action)) between 1 and 120),
  target_type text not null check (length(trim(target_type)) between 1 and 80),
  target_id uuid,
  safe_metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(safe_metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index service_requests_business_created_idx
  on public.service_requests (business_id, created_at desc);

create index service_requests_assignee_status_created_idx
  on public.service_requests (current_technician_id, status, created_at desc);

create index service_requests_awaiting_since_idx
  on public.service_requests (awaiting_since)
  where status = 'Awaiting assignment';

create index request_assignments_technician_idx
  on public.request_assignments (technician_id, assigned_at desc);

create index request_status_history_request_changed_idx
  on public.request_status_history (request_id, changed_at);

create index admin_audit_events_administrator_created_idx
  on public.admin_audit_events (administrator_id, created_at desc);