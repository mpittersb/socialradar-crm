import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

// The list page is gone (initiatives are picked from the nav dropdown), so
// /iniciativa lands on the most recent initiative instead.
export default async function InitiativesPage() {
  const { data } = await createServerSupabaseClient()
    .from("initiatives")
    .select("slug")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  redirect(data ? `/iniciativa/${data.slug}` : "/");
}
