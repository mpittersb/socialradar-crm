-- Run this in the Supabase Cloud project's SQL Editor.
-- Run this BEFORE deploying the matching app code.
-- Makes the contacts table columns configurable: label, options, visibility
-- and custom columns. The built-in columns are seeded here; custom column
-- values live in contacts.custom (jsonb), keyed by the column key.

create table if not exists contact_columns (
  key text primary key,
  label text not null,
  type text not null,
  options jsonb,
  position int not null default 0,
  hidden boolean not null default false,
  builtin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table contacts add column if not exists custom jsonb not null default '{}';

insert into contact_columns (key, label, type, options, position, builtin) values
  ('person_name', 'Nombre', 'text', null, 0, true),
  ('instagram', 'Instagram', 'text', null, 1, true),
  ('whatsapp', 'WhatsApp', 'phone', null, 2, true),
  ('phase', 'Fase', 'select',
    '["research","potencial","lead","cliente"]', 3, true),
  ('segments', 'Segmentos', 'multiselect',
    '["Organizadores","Relaciones Públicas","DJs","Academias","Artistas","Locales","Competidores","Agencias"]', 4, true),
  ('dolor_principal', 'Dolor principal', 'select',
    '["Difusión y contenido","Gestión de relaciones públicas","Gestión de artistas y profes","Logística del evento","Rentabilidad y costos","Sin dolor identificado","Sin respuesta"]', 5, true),
  ('notes', 'Notas', 'longtext', null, 6, true)
on conflict (key) do nothing;

alter table contact_columns enable row level security;

-- Permissive policy: fine for a single-user local/dev CRM using the anon key.
-- Tighten it (e.g. require auth.uid()) before exposing the project publicly.
-- Superseded by 0033_lock_down_rls.sql, which drops this policy: the app
-- now uses the service role from the server and the anon key has no access.
drop policy if exists "allow all on contact_columns" on contact_columns;
create policy "allow all on contact_columns"
  on contact_columns
  for all
  using (true)
  with check (true);
