-- Run this in the Supabase Cloud project's SQL Editor.
-- The active/closed toggle on contacts is removed (it will live in `phase`).
alter table contacts drop column if exists closed;
