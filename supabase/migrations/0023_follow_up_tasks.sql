-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this BEFORE deploying the matching app code.
-- Follow-ups become tasks: a contact inside an initiative can have many, each
-- with a title, an optional description and a due date, and it is completed
-- (completed_at) instead of overwritten. The composite foreign key makes it
-- impossible to have a follow-up for a contact that isn't in the initiative,
-- and removing the contact from the initiative removes its follow-ups.

create table if not exists follow_ups (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null,
  initiative_id uuid not null,
  title text not null,
  description text,
  due_date date not null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (contact_id, initiative_id)
    references contact_initiatives (contact_id, initiative_id)
    on delete cascade
);

create index if not exists follow_ups_contact_initiative_idx
  on follow_ups (contact_id, initiative_id);
create index if not exists follow_ups_initiative_id_idx
  on follow_ups (initiative_id);

alter table follow_ups enable row level security;

drop policy if exists "allow all on follow_ups" on follow_ups;
create policy "allow all on follow_ups"
  on follow_ups
  for all
  using (true)
  with check (true);

-- Each existing follow-up becomes the first (pending) task of its contact in
-- that initiative. Tasks always have a date: those saved without one get today.
insert into follow_ups (contact_id, initiative_id, title, due_date)
select
  contact_id,
  initiative_id,
  coalesce(nullif(trim(follow_up), ''), 'Seguimiento'),
  coalesce(follow_up_at, current_date)
from contact_initiatives
where follow_up_at is not null or nullif(trim(follow_up), '') is not null;

alter table contact_initiatives drop column follow_up_at;
alter table contact_initiatives drop column follow_up;
