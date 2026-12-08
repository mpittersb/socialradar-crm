-- Run this in the Supabase Cloud project's SQL Editor.
-- The Instagram accounts table becomes a general contacts table: the
-- person's name is now the primary field, and the Instagram handle
-- (renamed ig_handle -> instagram) is optional instead of required.

alter table instagram_accounts rename to contacts;
alter index instagram_accounts_pkey rename to contacts_pkey;

alter table contacts rename column ig_handle to instagram;
alter table contacts alter column instagram drop not null;

alter policy "allow all on instagram_accounts" on contacts
  rename to "allow all on contacts";
