-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this BEFORE deploying the matching app code.
-- "Dolor principal" moves from contacts to the initiative: it becomes a
-- select field in the initiative's field_defs and each contact's current
-- contacts.dolor_principal is copied into contact_initiatives.data. The old
-- contacts column is left untouched here (see 0021).

do $$
begin
  if (select count(*) from initiatives) <> 1 then
    raise exception 'expected exactly one initiative, found %',
      (select count(*) from initiatives);
  end if;
end $$;

-- Add the field (keeping the same options as the old contacts column).
update initiatives
set field_defs = field_defs || jsonb_build_array(jsonb_build_object(
  'key', 'dolor_principal',
  'label', 'Dolor principal',
  'type', 'select',
  'options', (select options from contact_columns where key = 'dolor_principal')
))
where not exists (
  select 1 from jsonb_array_elements(field_defs) f where f->>'key' = 'dolor_principal'
);

-- Copy each contact's value into its initiative row.
update contact_initiatives ci
set data = ci.data || jsonb_build_object('dolor_principal', c.dolor_principal)
from contacts c
where c.id = ci.contact_id
  and c.dolor_principal is not null;
