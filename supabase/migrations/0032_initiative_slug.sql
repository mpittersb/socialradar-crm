-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this BEFORE deploying the matching app code.
-- Initiatives are addressed by a readable slug of their name
-- (/iniciativa/<slug>) instead of their id. The app sets it on creation and
-- keeps it on rename; this backfills the existing ones.
alter table initiatives add column if not exists slug text;

with base as (
  select
    id,
    created_at,
    coalesce(
      nullif(
        trim(both '-' from regexp_replace(
          lower(translate(name, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun')),
          '[^a-z0-9]+', '-', 'g'
        )),
        ''
      ),
      'iniciativa'
    ) as slug
  from initiatives
  where slug is null
),
numbered as (
  select
    id,
    slug,
    row_number() over (partition by slug order by created_at, id) as n
  from base
)
update initiatives i
set slug = case when numbered.n = 1 then numbered.slug
                else numbered.slug || '-' || numbered.n end
from numbered
where i.id = numbered.id;

alter table initiatives alter column slug set not null;
create unique index if not exists initiatives_slug_key on initiatives (slug);

notify pgrst, 'reload schema';
