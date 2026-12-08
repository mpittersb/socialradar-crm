-- Run this in the Supabase Cloud project's SQL Editor.
create table if not exists interactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references instagram_accounts(id) on delete cascade,
  occurred_at date not null default current_date,
  phase_at_time text not null,
  channel text not null,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists interactions_account_id_idx on interactions(account_id);

alter table interactions enable row level security;

create policy "allow all on interactions"
  on interactions
  for all
  using (true)
  with check (true);
