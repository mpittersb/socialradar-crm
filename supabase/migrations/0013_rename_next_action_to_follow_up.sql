-- Run this in the Supabase Cloud project's SQL Editor.
-- "Próximo paso" is now called "seguimiento" (follow-up) everywhere; rename the
-- contacts columns to match. Run this BEFORE deploying the matching app code.
alter table contacts rename column next_action_at to follow_up_at;
alter table contacts rename column next_action to follow_up;
