-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this BEFORE deploying the matching app code.
-- Each initiative picks which contact columns (keys of contact_columns) its
-- table shows next to the name. The values are read from and written to the
-- contact itself, never copied. Instagram was always shown, so it stays on
-- by default.
alter table initiatives
  add column if not exists contact_column_keys text[] not null default '{instagram}';
