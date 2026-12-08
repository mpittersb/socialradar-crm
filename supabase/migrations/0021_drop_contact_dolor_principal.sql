-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this AFTER deploying the matching app code (the new code no longer
-- reads or writes contacts.dolor_principal; the old code would break without
-- it) and after checking that 0020 copied the values.
-- "Dolor principal" now lives only per initiative (field_defs / data).

delete from contact_columns where key = 'dolor_principal';

alter table contacts drop column if exists dolor_principal;
