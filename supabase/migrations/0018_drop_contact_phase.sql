-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this AFTER deploying the matching app code (the new code no longer
-- reads or writes contacts.phase; the old code would break without it).
-- Removes the contact phase: it now lives per initiative (a "Fase" field in
-- the initiative's field_defs). interactions.phase_at_time is kept as
-- historical data but is no longer written or shown.

delete from contact_columns where key = 'phase';

alter table contacts drop column if exists phase;
