-- Run this in the Supabase Cloud project's SQL Editor.
-- Follow-ups become their own table so they can be archived ("realizado")
-- instead of being overwritten every time, giving us a history of them —
-- separate from the interactions history.
create table if not exists follow_ups (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references contacts(id) on delete cascade,
  due_date date,
  text text,
  done boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists follow_ups_contact_id_idx on follow_ups(contact_id);

alter table follow_ups enable row level security;

create policy "allow all on follow_ups"
  on follow_ups
  for all
  using (true)
  with check (true);

-- Carry over any existing pending follow-up as the first row of history.
insert into follow_ups (contact_id, due_date, text, done, created_at)
select id, next_action_at, next_action, false, now()
from contacts
where next_action_at is not null or next_action is not null;

alter table contacts drop column next_action_at;
alter table contacts drop column next_action;
