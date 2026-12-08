-- Run this in the Supabase Cloud project's SQL Editor.
alter table instagram_accounts
  add column if not exists contacted boolean not null default false;
