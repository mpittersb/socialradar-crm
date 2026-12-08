-- Run this in the Supabase Cloud project's SQL Editor.
-- Follow-up tracking (history + "realizado") gets removed: there is always
-- exactly one active follow-up per contact, and past ones are not kept.
-- Back to plain columns on contacts, like before migration 0008.
alter table contacts
  add column if not exists next_action_at date,
  add column if not exists next_action text;

-- Carry over each contact's current active (not done) follow-up, picking
-- the soonest due date if a contact somehow has more than one.
update contacts
set next_action_at = active.due_date,
    next_action = active.text
from (
  select distinct on (contact_id) contact_id, due_date, text
  from follow_ups
  where done = false
  order by contact_id, due_date asc nulls last, created_at desc
) as active
where active.contact_id = contacts.id;

drop table follow_ups;
