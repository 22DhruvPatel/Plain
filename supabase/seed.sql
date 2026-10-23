insert into public.roles (role_name)
values ('Customer'), ('Technician'), ('Administrator')
on conflict (role_name) do nothing;

insert into public.service_catalog (
  name,
  customer_description,
  fixed_price_cad_cents,
  minimum_technician_tier,
  active
)
values
  (
    'New Employee Setup',
    'Set up accounts, licenses, and a workstation for a new employee.',
    9000,
    'Experienced',
    true
  ),
  (
    'Account and Password Recovery',
    'Recover access to an account using approved identity and recovery steps.',
    4500,
    'Experienced',
    true
  ),
  (
    'Network Check',
    'Observe Wi-Fi, speed, and signal and provide a report. No configuration changes are made.',
    9500,
    'Standard',
    true
  )
on conflict (name) do update
set customer_description = excluded.customer_description,
    fixed_price_cad_cents = excluded.fixed_price_cad_cents,
    minimum_technician_tier = excluded.minimum_technician_tier,
    active = excluded.active;