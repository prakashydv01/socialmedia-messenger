-- Multi-tenant inbox schema. Every row belongs to an organization.

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  created_at timestamptz default now()
);

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text default 'free',
  ai_enabled boolean default false,          -- org-wide AI switch (for later)
  created_at timestamptz default now()
);

create table org_members (
  org_id uuid references organizations on delete cascade,
  user_id uuid references profiles on delete cascade,
  role text not null default 'staff',        -- owner | admin | staff
  primary key (org_id, user_id)
);

-- One row per connected Facebook Page or Instagram account.
create table channel_connections (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  channel text not null check (channel in ('facebook','instagram')),
  external_account_id text not null,         -- Page ID or Instagram account ID
  page_id text,                              -- parent Page (needed to send on Instagram)
  display_name text,
  access_token_encrypted text not null,
  status text default 'active',              -- active | needs_reauth | disabled
  created_at timestamptz default now(),
  unique (channel, external_account_id)
);

create table contacts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  channel text not null,
  external_id text not null,                 -- PSID (Messenger) or IGSID (Instagram)
  name text,
  avatar_url text,
  created_at timestamptz default now(),
  unique (org_id, channel, external_id)
);

create table conversations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  connection_id uuid not null references channel_connections on delete cascade,
  contact_id uuid not null references contacts on delete cascade,
  channel text not null,
  status text default 'open',                -- open | closed
  assigned_to uuid references profiles,
  ai_enabled boolean default false,
  unread_count int default 0,
  last_message_preview text,
  last_inbound_at timestamptz,               -- drives the 24-hour reply window
  last_message_at timestamptz default now(),
  unique (connection_id, contact_id)
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  conversation_id uuid not null references conversations on delete cascade,
  direction text not null check (direction in ('in','out')),
  sender_type text not null default 'customer' check (sender_type in ('customer','staff','ai')),
  sent_by uuid references profiles,
  body text,
  attachments jsonb default '[]',
  external_id text unique,                   -- Meta message id; dedupes webhook retries
  created_at timestamptz default now()
);

create index on messages (conversation_id, created_at);
create index on conversations (org_id, last_message_at desc);

-- ---------- Row Level Security ----------
create or replace function is_org_member(oid uuid) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from org_members where org_id = oid and user_id = auth.uid());
$$;

alter table profiles enable row level security;
alter table organizations enable row level security;
alter table org_members enable row level security;
alter table channel_connections enable row level security;
alter table contacts enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;

create policy "own profile" on profiles for select using (id = auth.uid());
create policy "member orgs" on organizations for select using (is_org_member(id));
create policy "own memberships" on org_members for select using (user_id = auth.uid());
create policy "org connections" on channel_connections for select using (is_org_member(org_id));
create policy "org contacts" on contacts for select using (is_org_member(org_id));
create policy "org conversations" on conversations for select using (is_org_member(org_id));
create policy "org conversations update" on conversations for update using (is_org_member(org_id));
create policy "org messages" on messages for select using (is_org_member(org_id));

-- Tokens must never reach the browser: expose only safe columns.
revoke select on channel_connections from anon, authenticated;
grant select (id, org_id, channel, external_account_id, display_name, status, created_at)
  on channel_connections to authenticated;

-- Inserts of messages/contacts/connections happen server-side with the service role.

-- ---------- New user => profile + organization + owner membership ----------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare new_org uuid;
begin
  insert into profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  insert into organizations (name) values (coalesce(split_part(new.email,'@',1), 'My business') || '''s workspace')
    returning id into new_org;
  insert into org_members (org_id, user_id, role) values (new_org, new.id, 'owner');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- Realtime ----------
alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table conversations;
