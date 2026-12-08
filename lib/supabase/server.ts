import "server-only";
import { createClient } from "@supabase/supabase-js";

// Every database call goes through the server (server components and server
// actions) with the service role key, which bypasses RLS. The tables have RLS
// enabled and no policies (see migration 0033), so the public anon key cannot
// read or write anything. `server-only` makes the build fail if this module is
// ever imported from a client component, so the key never reaches the browser.
export function createServerSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars"
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
