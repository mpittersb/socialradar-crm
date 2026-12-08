-- Run this in the Supabase Cloud project's SQL Editor.
-- The contacts table header is written "Whatsapp" (first letter only
-- capitalized) everywhere in the app. Only touches it if it wasn't renamed.
update contact_columns
set label = 'Whatsapp'
where key = 'whatsapp' and label = 'WhatsApp';
