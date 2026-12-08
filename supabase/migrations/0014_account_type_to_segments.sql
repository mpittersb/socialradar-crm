-- Run this in the Supabase Cloud project's SQL Editor.
-- "Tipo de cuenta" (account_type, single value) becomes "segmentos"
-- (segments, multi-select text[]), with a new closed list of segments.
-- "Non-classified" no longer exists: those contacts get no segments ('{}').
-- Run this BEFORE deploying the matching app code.
alter table contacts rename column account_type to segments;

alter table contacts alter column segments type text[] using
  array_remove(array[case segments
    when 'Congress' then 'Organizadores'
    when 'Session' then 'Organizadores'
    when 'Organizador' then 'Organizadores'
    when 'RRPP' then 'Relaciones Públicas'
    when 'DJ' then 'DJs'
    when 'Academy' then 'Academias'
    when 'Dancer' then 'Artistas'
    when 'Artist' then 'Artistas'
    when 'Agrupación' then 'Artistas'
    when 'Venue' then 'Locales'
    when 'Recopilatorio' then 'Competidores'
    else null
  end], null);

alter table contacts alter column segments set default '{}';
alter table contacts alter column segments set not null;
