-- Run this in the Supabase Cloud project's SQL Editor.
-- Legacy notes stored the channel in lowercase ("instagram", "whatsapp"...),
-- which doesn't match the options the app offers ("Instagram", "Whatsapp"...).
-- Capitalize them so every note uses the same values.
update notes
set source = initcap(source)
where source is not null and source <> initcap(source);
