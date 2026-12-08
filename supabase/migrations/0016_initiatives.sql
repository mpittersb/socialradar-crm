-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this BEFORE deploying the matching app code.
-- Adds initiatives: a contact can belong to many initiatives and an
-- initiative has many contacts (join table). Each initiative defines its own
-- custom fields in field_defs (jsonb); the per-contact values for those
-- fields live in contact_initiatives.data (jsonb), keyed by field key.

create table if not exists initiatives (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  status text not null default 'active',
  field_defs jsonb not null default '[]',
  created_at timestamptz not null default now()
);

create table if not exists contact_initiatives (
  contact_id uuid not null references contacts(id) on delete cascade,
  initiative_id uuid not null references initiatives(id) on delete cascade,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  primary key (contact_id, initiative_id)
);

create index if not exists contact_initiatives_contact_id_idx
  on contact_initiatives (contact_id);
create index if not exists contact_initiatives_initiative_id_idx
  on contact_initiatives (initiative_id);

alter table initiatives enable row level security;
alter table contact_initiatives enable row level security;

-- Permissive policies: fine for a single-user local/dev CRM using the anon key.
-- Tighten these (e.g. require auth.uid()) before exposing the project publicly.
-- Superseded by 0033_lock_down_rls.sql, which drops these policies: the app
-- now uses the service role from the server and the anon key has no access.
drop policy if exists "allow all on initiatives" on initiatives;
create policy "allow all on initiatives"
  on initiatives
  for all
  using (true)
  with check (true);

drop policy if exists "allow all on contact_initiatives" on contact_initiatives;
create policy "allow all on contact_initiatives"
  on contact_initiatives
  for all
  using (true)
  with check (true);
