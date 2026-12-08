-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this AFTER deploying the matching app code.
-- Initiatives no longer have a built-in "Seguimiento" column: any table can
-- add a "Fecha de seguimiento" column instead. The follow-ups themselves are
-- untouched; only the column's show/hide flag goes away.
alter table initiatives drop column if exists show_follow_up;

notify pgrst, 'reload schema';
