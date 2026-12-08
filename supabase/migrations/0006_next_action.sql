-- Run this in the Supabase Cloud project's SQL Editor.
alter table instagram_accounts
  add column if not exists next_action_at date,
  add column if not exists next_action text;
