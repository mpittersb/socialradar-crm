-- Run this in the Supabase Cloud project's SQL Editor.
-- Data fix: contacts whose "Dolor principal" is "Sin respuesta" (they were
-- marked that way in Contactos before phases moved into the initiative) get
-- the phase "Sin respuesta" in their initiative. Values are compared
-- case-insensitively because the copied data is stored in lowercase.

update contact_initiatives
set data = data || jsonb_build_object('fase', 'Sin respuesta')
where lower(trim(data->>'dolor_principal')) = 'sin respuesta';
