-- Run this in the Supabase Cloud project's SQL Editor.
-- Interactions can be logged for contacts that have no phase yet.
alter table interactions alter column phase_at_time drop not null;
