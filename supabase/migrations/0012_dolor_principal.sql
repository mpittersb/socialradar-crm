-- Run this in the Supabase Cloud project's SQL Editor.
-- Single-select field summarizing the main pain point extracted from a
-- contact's interactions (see DOLOR_PRINCIPAL_OPTIONS in lib/types.ts).
alter table contacts add column if not exists dolor_principal text;
