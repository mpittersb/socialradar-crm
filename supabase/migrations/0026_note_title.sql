-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this BEFORE deploying the matching app code.
-- Notes get a title next to their body. It is optional: existing notes keep
-- it empty and show as "Nota sin título".
alter table notes add column if not exists title text;

notify pgrst, 'reload schema';
