-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this BEFORE deploying the matching app code.
-- Follow-up and interaction history now live in initiatives: a follow-up is
-- per (contact, initiative) and every new interaction belongs to an
-- initiative. Legacy interactions keep initiative_id = null and show up as
-- "Sin iniciativa" in the contact's history.

alter table contact_initiatives add column if not exists follow_up_at date;
alter table contact_initiatives add column if not exists follow_up text;

-- The follow-up column of an initiative's table is hidden by default; turning
-- it on/off never touches the stored follow-ups.
alter table initiatives add column if not exists show_follow_up boolean not null default false;

alter table interactions
  add column if not exists initiative_id uuid references initiatives(id) on delete set null;

create index if not exists interactions_initiative_id_idx
  on interactions (initiative_id);

-- Carry over existing follow-ups when there is no ambiguity: contacts that
-- belong to exactly one initiative. The rest keep the old contacts.follow_up*
-- values (no longer read by the app) so nothing is lost; reassign them by hand
-- and then drop the columns.
update contact_initiatives ci
set follow_up_at = c.follow_up_at,
    follow_up = c.follow_up
from contacts c
where c.id = ci.contact_id
  and (c.follow_up_at is not null or c.follow_up is not null)
  and (select count(*) from contact_initiatives x where x.contact_id = c.id) = 1;

-- Same for legacy interactions of contacts in exactly one initiative.
update interactions i
set initiative_id = (
  select ci.initiative_id from contact_initiatives ci where ci.contact_id = i.account_id
)
where i.initiative_id is null
  and (select count(*) from contact_initiatives ci where ci.contact_id = i.account_id) = 1;
