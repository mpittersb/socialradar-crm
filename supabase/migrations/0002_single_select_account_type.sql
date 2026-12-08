-- Run this in the Supabase Cloud project's SQL Editor.
-- Moves account_types (multi-select array) to a single-select account_type,
-- and drops ig_account_url since the URL is now derived from ig_handle
-- (https://www.instagram.com/<ig_handle>/) instead of being stored.

alter table instagram_accounts
  drop column if exists ig_account_url,
  drop column if exists account_types,
  add column if not exists account_type text;

-- Clear existing rows: the app will reseed from the CSV with the new
-- single-select shape (npm run seed).
truncate table instagram_accounts;
