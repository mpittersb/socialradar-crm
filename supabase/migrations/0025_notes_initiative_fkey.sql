-- Run this in the Supabase Cloud project's SQL Editor.
-- 0024 replaced the direct notes.initiative_id -> initiatives foreign key with
-- the composite one to contact_initiatives, and PostgREST needs the direct one
-- to embed initiatives(name) when reading notes. Both can coexist.
alter table notes
  add constraint notes_initiative_id_fkey
  foreign key (initiative_id) references initiatives (id) on delete cascade;

notify pgrst, 'reload schema';
