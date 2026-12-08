"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  coerceFieldValue,
  fieldDefSchema,
  fieldDefsSchema,
  followUpInputSchema,
  initiativeInputSchema,
  parseFieldValue,
  slugifyFieldKey,
  slugifyInitiativeName,
} from "@/lib/schemas";
import {
  isOptionType,
  type FieldDef,
  type FieldType,
  type FieldValue,
  type ContactPatch,
  type FollowUp,
  type Initiative,
} from "@/lib/types";

function revalidateInitiatives() {
  // The root layout lists initiatives in the nav, so refresh everything.
  revalidatePath("/", "layout");
}

// Slug of `name` not used by any other initiative ("foo", "foo-2", ...). Set
// once on creation and kept on rename, so links to an initiative never break.
async function uniqueInitiativeSlug(name: string) {
  const base = slugifyInitiativeName(name);
  const { data, error } = await createServerSupabaseClient()
    .from("initiatives")
    .select("slug")
    .like("slug", `${base}%`);

  if (error) throw new Error(error.message);
  const taken = new Set((data ?? []).map((r) => r.slug as string));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

async function getFieldDefs(initiativeId: string): Promise<FieldDef[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("initiatives")
    .select("field_defs")
    .eq("id", initiativeId)
    .single();

  if (error) throw new Error(error.message);
  return fieldDefsSchema.parse(data.field_defs);
}

async function saveFieldDefs(initiativeId: string, defs: FieldDef[]) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("initiatives")
    .update({ field_defs: fieldDefsSchema.parse(defs) })
    .eq("id", initiativeId);

  if (error) throw new Error(error.message);
  revalidateInitiatives();
}

// Read used by the contact dialog: every initiative a contact is in, with
// the initiative's field definitions and the contact's values.
export async function getContactInitiatives(contactId: string): Promise<
  {
    initiative_id: string;
    name: string;
    field_defs: FieldDef[];
    data: Record<string, FieldValue>;
    follow_ups: FollowUp[];
  }[]
> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("contact_initiatives")
    .select("initiative_id, data, initiatives(name, field_defs)")
    .eq("contact_id", contactId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);

  const { data: pending, error: pendingError } = await supabase
    .from("follow_ups")
    .select("*")
    .eq("contact_id", contactId)
    .is("completed_at", null)
    .order("due_date", { ascending: true });

  if (pendingError) throw new Error(pendingError.message);

  return (
    data as unknown as {
      initiative_id: string;
      data: Record<string, FieldValue>;
      initiatives: { name: string; field_defs: unknown } | null;
    }[]
  ).flatMap((row) =>
    row.initiatives
      ? [
          {
            initiative_id: row.initiative_id,
            name: row.initiatives.name,
            field_defs: fieldDefsSchema.parse(row.initiatives.field_defs),
            data: row.data,
            follow_ups: (pending as FollowUp[]).filter(
              (f) => f.initiative_id === row.initiative_id,
            ),
          },
        ]
      : [],
  );
}

export async function createInitiative(input: {
  name: string;
  description?: string | null;
}): Promise<Initiative> {
  const parsed = initiativeInputSchema.parse(input);
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("initiatives")
    .insert({
      name: parsed.name,
      slug: await uniqueInitiativeSlug(parsed.name),
      description: parsed.description || null,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  revalidateInitiatives();
  return data;
}

export async function updateInitiative(
  id: string,
  input: {
    name?: string;
    description?: string | null;
    status?: string;
  },
) {
  const parsed = initiativeInputSchema.partial().parse(input);
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("initiatives")
    .update(parsed)
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidateInitiatives();
}

export async function deleteInitiative(id: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("initiatives").delete().eq("id", id);

  if (error) throw new Error(error.message);

  revalidateInitiatives();
}

// Appends a custom field to the initiative. The key is generated here (a
// slug of the label) and never changes afterwards.
export async function addFieldDef(
  initiativeId: string,
  input: { label: string; type: FieldType; options?: string[] },
): Promise<FieldDef> {
  const defs = await getFieldDefs(initiativeId);
  const def = fieldDefSchema.parse({
    key: slugifyFieldKey(input.label, defs),
    label: input.label,
    type: input.type,
    options: isOptionType(input.type) ? input.options : undefined,
  });

  await saveFieldDefs(initiativeId, [...defs, def]);
  return def;
}

// Label, type and options can change (`key` stays stable). `renames` maps an
// old option to its new name; options dropped from `options` are deleted.
// Values already saved in contact_initiatives.data are migrated to match.
export async function updateFieldDef(
  initiativeId: string,
  key: string,
  patch: {
    label?: string;
    type?: FieldType;
    options?: string[];
    renames?: Record<string, string>;
  },
) {
  const defs = await getFieldDefs(initiativeId);
  const current = defs.find((d) => d.key === key);
  if (!current) throw new Error("unknown field");

  const type = patch.type ?? current.type;
  const next = fieldDefSchema.parse({
    key,
    label: patch.label ?? current.label,
    type,
    options: isOptionType(type)
      ? (patch.options ?? current.options)
      : undefined,
  });

  const renames = patch.renames ?? {};
  const removed = (current.options ?? []).filter(
    (o) => !(next.options ?? []).includes(o) && !(o in renames),
  );
  const optionsChanged =
    isOptionType(current.type) &&
    (Object.keys(renames).length > 0 || removed.length > 0);

  if (optionsChanged || type !== current.type) {
    const supabase = createServerSupabaseClient();
    const { data: links, error } = await supabase
      .from("contact_initiatives")
      .select("contact_id, data")
      .eq("initiative_id", initiativeId);
    if (error) throw new Error(error.message);

    for (const link of links ?? []) {
      const data = link.data as Record<string, FieldValue>;
      const value = data[key];
      if (value === undefined || value === null) continue;
      let migrated: FieldValue = value;
      if (type !== current.type) {
        migrated = coerceFieldValue(next, value);
      } else if (Array.isArray(value)) {
        migrated = value
          .map((v) => renames[v] ?? v)
          .filter((v) => !removed.includes(v));
        if (migrated.length === 0) migrated = null;
      } else if (typeof value === "string") {
        migrated = removed.includes(value) ? null : (renames[value] ?? value);
      }
      if (JSON.stringify(migrated) === JSON.stringify(value)) continue;
      const { error: updateError } = await supabase
        .from("contact_initiatives")
        .update({ data: { ...data, [key]: migrated } })
        .eq("contact_id", link.contact_id)
        .eq("initiative_id", initiativeId);
      if (updateError) throw new Error(updateError.message);
    }
  }

  await saveFieldDefs(
    initiativeId,
    defs.map((d) => (d.key === key ? next : d)),
  );
}

// Removes the column from the initiative. Values already saved in
// contact_initiatives.data are left in place (just no longer shown).
export async function removeFieldDef(initiativeId: string, key: string) {
  const defs = await getFieldDefs(initiativeId);
  await saveFieldDefs(
    initiativeId,
    defs.filter((d) => d.key !== key),
  );
}

// Which contact columns the initiative's table shows. Only the list of keys is
// stored here; the values stay on the contacts.
export async function setInitiativeContactColumns(
  initiativeId: string,
  keys: string[],
) {
  const supabase = createServerSupabaseClient();
  const { data: columns, error: columnsError } = await supabase
    .from("contact_columns")
    .select("key");
  if (columnsError) throw new Error(columnsError.message);
  const known = new Set((columns ?? []).map((c) => c.key as string));
  const { error } = await supabase
    .from("initiatives")
    .update({
      contact_column_keys: Array.from(new Set(keys)).filter((k) =>
        known.has(k),
      ),
    })
    .eq("id", initiativeId);

  if (error) throw new Error(error.message);
  revalidateInitiatives();
}

export async function addContactsToInitiative(
  initiativeId: string,
  contactIds: string[],
) {
  if (contactIds.length === 0) return;
  const supabase = createServerSupabaseClient();
  // ignoreDuplicates keeps existing links (and their data) untouched.
  const { error } = await supabase.from("contact_initiatives").upsert(
    contactIds.map((contact_id) => ({
      contact_id,
      initiative_id: initiativeId,
    })),
    { onConflict: "contact_id,initiative_id", ignoreDuplicates: true },
  );

  if (error) throw new Error(error.message);

  revalidateInitiatives();
}

export async function removeContactsFromInitiative(
  contactIds: string[],
  initiativeId: string,
) {
  if (contactIds.length === 0) return;
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("contact_initiatives")
    .delete()
    .eq("initiative_id", initiativeId)
    .in("contact_id", contactIds);

  if (error) throw new Error(error.message);

  revalidateInitiatives();
}

export async function removeContactFromInitiative(
  contactId: string,
  initiativeId: string,
) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("contact_initiatives")
    .delete()
    .eq("contact_id", contactId)
    .eq("initiative_id", initiativeId);

  if (error) throw new Error(error.message);

  revalidateInitiatives();
}

// Sets one custom field of one contact inside one initiative. The value is
// validated against the initiative's field definition, then merged into the
// existing `data` object.
export async function updateLinkData(
  contactId: string,
  initiativeId: string,
  key: string,
  value: unknown,
): Promise<FieldValue> {
  const defs = await getFieldDefs(initiativeId);
  const def = defs.find((d) => d.key === key);
  if (!def) throw new Error("unknown field");
  const parsed = parseFieldValue(def, value);

  const supabase = createServerSupabaseClient();
  const { data: link, error: readError } = await supabase
    .from("contact_initiatives")
    .select("data")
    .eq("contact_id", contactId)
    .eq("initiative_id", initiativeId)
    .single();

  if (readError) throw new Error(readError.message);

  const { error } = await supabase
    .from("contact_initiatives")
    .update({ data: { ...link.data, [key]: parsed } })
    .eq("contact_id", contactId)
    .eq("initiative_id", initiativeId);

  if (error) throw new Error(error.message);

  revalidateInitiatives();
  return parsed;
}

// Adds a note to one or many contacts of an initiative. Notes always belong to
// an initiative.
export async function updateInitiativeContacts(input: {
  initiativeId: string;
  contactIds: string[];
  patch: ContactPatch;
}) {
  const { initiativeId, contactIds, patch } = input;
  if (contactIds.length === 0) return;
  const supabase = createServerSupabaseClient();

  if (patch.note) {
    const { error } = await supabase.from("notes").insert(
      contactIds.map((id) => ({
        contact_id: id,
        initiative_id: initiativeId,
        occurred_at: patch.note!.occurred_at,
        source: patch.note!.source,
        title: patch.note!.title,
        body: patch.note!.body,
      })),
    );
    if (error) throw new Error(error.message);
  }

  revalidateInitiatives();
}

// --- follow-ups ---------------------------------------------------------------

// Every follow-up (pending and completed) of one contact in one initiative,
// pending first by due date, then completed most recent first.
export async function getFollowUps(
  contactId: string,
  initiativeId: string,
): Promise<FollowUp[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("follow_ups")
    .select("*")
    .eq("contact_id", contactId)
    .eq("initiative_id", initiativeId)
    .order("due_date", { ascending: true });

  if (error) throw new Error(error.message);
  const all = data as FollowUp[];
  return [
    ...all.filter((f) => !f.completed_at),
    ...all
      .filter((f) => f.completed_at)
      .sort((a, b) => b.completed_at!.localeCompare(a.completed_at!)),
  ];
}

// Pending follow-ups of the given contacts in an initiative, soonest first.
// Every mutation below returns this so the client can refresh its rows.
async function pendingFollowUps(
  initiativeId: string,
  contactIds: string[],
): Promise<FollowUp[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("follow_ups")
    .select("*")
    .eq("initiative_id", initiativeId)
    .in("contact_id", contactIds)
    .is("completed_at", null)
    .order("due_date", { ascending: true });

  if (error) throw new Error(error.message);
  return data as FollowUp[];
}

// Creates the same follow-up for one or many contacts of an initiative.
export async function addFollowUp(input: {
  initiativeId: string;
  contactIds: string[];
  text: string;
  dueDate: string;
}): Promise<FollowUp[]> {
  const parsed = followUpInputSchema.parse(input);
  if (input.contactIds.length === 0) return [];
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("follow_ups").insert(
    input.contactIds.map((contact_id) => ({
      contact_id,
      initiative_id: input.initiativeId,
      text: parsed.text,
      due_date: parsed.dueDate,
    })),
  );
  if (error) throw new Error(error.message);

  revalidateInitiatives();
  return pendingFollowUps(input.initiativeId, input.contactIds);
}

export async function updateFollowUp(
  id: string,
  initiativeId: string,
  contactId: string,
  input: { text: string; dueDate: string },
): Promise<FollowUp[]> {
  const parsed = followUpInputSchema.parse(input);
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("follow_ups")
    .update({
      text: parsed.text,
      due_date: parsed.dueDate,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidateInitiatives();
  return pendingFollowUps(initiativeId, [contactId]);
}

export async function setFollowUpDone(
  id: string,
  initiativeId: string,
  contactId: string,
  done: boolean,
): Promise<FollowUp[]> {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("follow_ups")
    .update({ completed_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error(error.message);

  revalidateInitiatives();
  return pendingFollowUps(initiativeId, [contactId]);
}

export async function deleteFollowUp(
  id: string,
  initiativeId: string,
  contactId: string,
): Promise<FollowUp[]> {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("follow_ups").delete().eq("id", id);
  if (error) throw new Error(error.message);

  revalidateInitiatives();
  return pendingFollowUps(initiativeId, [contactId]);
}

// Bulk: marks every pending follow-up of the given contacts as completed.
export async function completePendingFollowUps(
  initiativeId: string,
  contactIds: string[],
): Promise<FollowUp[]> {
  if (contactIds.length === 0) return [];
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("follow_ups")
    .update({ completed_at: new Date().toISOString() })
    .eq("initiative_id", initiativeId)
    .in("contact_id", contactIds)
    .is("completed_at", null);
  if (error) throw new Error(error.message);

  revalidateInitiatives();
  return [];
}
