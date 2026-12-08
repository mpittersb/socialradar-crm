-- Run this in the Supabase Cloud project's SQL Editor.
create table if not exists instagram_accounts (
  id uuid primary key default gen_random_uuid(),
  ig_handle text not null,
  ig_account_url text,
  account_types text[] not null default '{}',
  created_at timestamptz not null default now()
);

alter table instagram_accounts enable row level security;

-- Permissive policy: fine for a single-user local/dev CRM using the anon key.
-- Tighten this (e.g. require auth.uid()) before exposing the project publicly.
-- Superseded by 0033_lock_down_rls.sql, which drops this policy: the app
-- now uses the service role from the server and the anon key has no access.
create policy "allow all on instagram_accounts"
  on instagram_accounts
  for all
  using (true)
  with check (true);
