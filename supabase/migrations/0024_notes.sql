-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this BEFORE deploying the matching app code.
-- Interactions become notes: any piece of information that helps understand a
-- contact (from them, from someone else, or seen by us). A note always belongs
-- to a contact inside an initiative, like follow-ups: the composite foreign
-- key makes it impossible to have a note for a contact that isn't in the
-- initiative, and removing the contact from the initiative removes its notes.
-- The channel becomes an optional "source" and phase_at_time is dropped.

-- Legacy notes without an initiative go to the only existing one. The
-- subquery fails on purpose if there is more than one initiative.
update interactions
set initiative_id = (select id from initiatives)
where initiative_id is null;

-- Their contacts join that initiative if they weren't in it yet, so the
-- composite foreign key below holds.
insert into contact_initiatives (contact_id, initiative_id)
select distinct account_id, initiative_id
from interactions
on conflict do nothing;

alter table interactions rename to notes;
alter table notes rename column account_id to contact_id;
alter table notes rename column notes to body;
alter table notes rename column channel to source;
alter table notes alter column source drop not null;
alter table notes drop column if exists phase_at_time;

alter table notes drop constraint if exists interactions_account_id_fkey;
alter table notes drop constraint if exists interactions_initiative_id_fkey;
alter table notes alter column initiative_id set not null;
alter table notes
  add constraint notes_contact_initiative_fkey
  foreign key (contact_id, initiative_id)
  references contact_initiatives (contact_id, initiative_id)
  on delete cascade;

alter index if exists interactions_pkey rename to notes_pkey;
drop index if exists interactions_account_id_idx;
drop index if exists interactions_initiative_id_idx;
create index if not exists notes_contact_initiative_idx
  on notes (contact_id, initiative_id);
create index if not exists notes_initiative_id_idx
  on notes (initiative_id);

alter policy "allow all on interactions" on notes rename to "allow all on notes";
