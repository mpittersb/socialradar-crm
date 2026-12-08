-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this BEFORE deploying the matching app code.
-- A follow-up is just a text and a due date: title and description merge into
-- a single "text" column (the description, if any, goes on a new line).
alter table follow_ups rename column title to text;

update follow_ups
set text = text || E'\n' || description
where nullif(trim(description), '') is not null;

alter table follow_ups drop column description;

notify pgrst, 'reload schema';
