import { AccountsTable } from "@/components/accounts-table";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getContactColumns } from "@/app/columns-actions";
import type { Contact } from "@/lib/types";

const PAGE_SIZE = 1000;

export default async function Home() {
  const supabase = createServerSupabaseClient();

  let columnDefs;
  try {
    columnDefs = await getContactColumns();
  } catch (err) {
    return (
      <div className="p-8 text-destructive">
        Error cargando columnas (¿ejecutaste la migración 0017?):{" "}
        {err instanceof Error ? err.message : String(err)}
      </div>
    );
  }

  // PostgREST caps a single response at ~1000 rows, so page through
  // everything here to load the full dataset up front.
  const data: Contact[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data: batch, error } = await supabase
      .from("contacts")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      return (
        <div className="p-8 text-destructive">
          Error cargando contactos: {error.message}
        </div>
      );
    }

    data.push(...(batch as Contact[]));
    if (!batch || batch.length < PAGE_SIZE) break;
  }

  // Soonest pending follow-up of each contact, across its initiatives, for
  // "Fecha de seguimiento" columns.
  const followUpDates: Record<string, string> = {};
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data: batch, error } = await supabase
      .from("follow_ups")
      .select("contact_id, due_date")
      .is("completed_at", null)
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      return (
        <div className="p-8 text-destructive">
          Error cargando seguimientos: {error.message}
        </div>
      );
    }

    for (const f of batch as { contact_id: string; due_date: string }[]) {
      const prev = followUpDates[f.contact_id];
      if (!prev || f.due_date < prev) followUpDates[f.contact_id] = f.due_date;
    }
    if (!batch || batch.length < PAGE_SIZE) break;
  }

  return (
    <main className="flex h-[calc(100dvh-3rem)] w-full flex-col overflow-hidden">
      {/* Remounts when the column config changes (rename, options, add or
          remove), so the table's local copy of the rows picks up the
          migrated values. Plain cell edits keep the same key. */}
      <AccountsTable
        key={JSON.stringify(columnDefs)}
        initialData={data}
        initialFollowUpDates={followUpDates}
        columnDefs={columnDefs}
      />
    </main>
  );
}
