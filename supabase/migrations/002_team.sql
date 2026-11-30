create table invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  email text not null,
  role text not null default 'staff' check (role in ('admin','staff')),
  token text not null unique,
  invited_by uuid references profiles,
  created_at timestamptz default now(),
  expires_at timestamptz default now() + interval '7 days',
  accepted_at timestamptz
);
alter table invitations enable row level security;
-- No policies on purpose: only the server (service role) reads or writes invitations.
