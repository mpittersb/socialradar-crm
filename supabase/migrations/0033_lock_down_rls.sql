-- Run this in the Supabase Cloud project's SQL Editor.
-- Locks the database down to the server. The app now talks to Supabase only
-- from the server with the service role key, which bypasses RLS, so the
-- permissive "allow all" policies are no longer needed. Dropping them while
-- keeping RLS enabled leaves the anon and authenticated roles with no access:
-- the public anon key can no longer read or write any table.

drop policy if exists "allow all on contacts" on contacts;
drop policy if exists "allow all on notes" on notes;
drop policy if exists "allow all on follow_ups" on follow_ups;
drop policy if exists "allow all on initiatives" on initiatives;
drop policy if exists "allow all on contact_initiatives" on contact_initiatives;
drop policy if exists "allow all on contact_columns" on contact_columns;

alter table contacts enable row level security;
alter table notes enable row level security;
alter table follow_ups enable row level security;
alter table initiatives enable row level security;
alter table contact_initiatives enable row level security;
alter table contact_columns enable row level security;

-- Check: this should return no rows.
-- select tablename, policyname from pg_policies where schemaname = 'public';
