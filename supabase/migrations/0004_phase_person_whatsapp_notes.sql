-- Run this in the Supabase Cloud project's SQL Editor.
alter table instagram_accounts
  add column if not exists phase text,
  add column if not exists notes text,
  add column if not exists person_name text,
  add column if not exists whatsapp text;
