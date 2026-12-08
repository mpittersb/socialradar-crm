-- Run this in the Supabase Cloud project's SQL Editor.
-- Contact closing is independent of `phase` — a contact can be closed at
-- any phase, we just mark that no further follow-up is expected.
alter table contacts add column closed boolean not null default false;
