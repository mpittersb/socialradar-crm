import { notFound } from "next/navigation";
import {
  InitiativeTable,
  type InitiativeContactRow,
} from "@/components/initiatives/initiative-table";
import { fieldDefsSchema } from "@/lib/schemas";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getContactColumns } from "@/app/columns-actions";
import type { Contact, FieldValue, FollowUp } from "@/lib/types";

const PAGE_SIZE = 1000;

interface LinkRow {
  contact_id: string;
  data: Record<string, FieldValue>;
  contacts: Contact | null;
}

export default async function InitiativePage({
  params,
}: PageProps<"/iniciativa/[slug]">) {
  const { slug } = await params;
  const supabase = createServerSupabaseClient();

  const { data: initiative, error } = await supabase
    .from("initiatives")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    return (
      <div className="p-8 text-destructive">
        Error cargando la iniciativa: {error.message}
      </div>
    );
  }
  if (!initiative) notFound();
  const id: string = initiative.id;

  const { data: links, error: linksError } = await supabase
    .from("contact_initiatives")
    .select("contact_id, data, contacts(*)")
    .eq("initiative_id", id)
    .order("created_at", { ascending: true });

  if (linksError) {
    return (
      <div className="p-8 text-destructive">
        Error cargando contactos: {linksError.message}
      </div>
    );
  }

  // Pending follow-ups, paged like the contacts below.
  const followUps: FollowUp[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data: batch, error: followUpsError } = await supabase
      .from("follow_ups")
      .select("*")
      .eq("initiative_id", id)
      .is("completed_at", null)
      .order("due_date", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (followUpsError) {
      return (
        <div className="p-8 text-destructive">
          Error cargando seguimientos (¿ejecutaste la migración 0023?):{" "}
          {followUpsError.message}
        </div>
      );
    }
    followUps.push(...(batch as FollowUp[]));
    if (!batch || batch.length < PAGE_SIZE) break;
  }

  // Contacts (id + display fields only) for the "add contacts" picker,
  // paged because PostgREST caps a response at ~1000 rows.
  const allContacts: {
    id: string;
    person_name: string | null;
    instagram: string | null;
  }[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data: batch, error: contactsError } = await supabase
      .from("contacts")
      .select("id, person_name, instagram")
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (contactsError) {
      return (
        <div className="p-8 text-destructive">
          Error cargando contactos: {contactsError.message}
        </div>
      );
    }
    allContacts.push(...(batch ?? []));
    if (!batch || batch.length < PAGE_SIZE) break;
  }

  const fieldDefs = fieldDefsSchema.parse(initiative.field_defs);
  // Falls back to the old fixed Instagram column until migration 0031 runs.
  const contactColumnKeys: string[] =
    initiative.contact_column_keys ?? ["instagram"];
  const columnDefs = await getContactColumns();
  const linkRows = links as unknown as LinkRow[];
  const rows: InitiativeContactRow[] = linkRows.flatMap((l) =>
    l.contacts ? [
        {
          contact: l.contacts,
          data: l.data,
          follow_ups: followUps.filter((f) => f.contact_id === l.contact_id),
        },
      ] : [],
  );
  const linked = new Set(rows.map((r) => r.contact.id));
  const availableContacts = allContacts.filter((c) => !linked.has(c.id));

  return (
    <main className="flex h-[calc(100dvh-3rem)] w-full flex-col overflow-hidden">
      {/* Remounts when the set of contacts or columns changes (add/remove),
          so the table's local copy of the rows picks up the fresh data.
          Plain cell edits keep the same key and don't remount. */}
      <InitiativeTable
        key={`${JSON.stringify(fieldDefs)}|${contactColumnKeys.join(",")}|${rows.map((r) => r.contact.id).join(",")}`}
        initiativeId={id}
        fieldDefs={fieldDefs}
        initialRows={rows}
        availableContacts={availableContacts}
        columnDefs={columnDefs}
        contactColumnKeys={contactColumnKeys}
      />
    </main>
  );
}
