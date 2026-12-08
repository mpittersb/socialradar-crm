"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  coerceFieldValue,
  fieldDefSchema,
  parseFieldValue,
  slugifyFieldKey,
} from "@/lib/schemas";
import {
  isOptionType,
  type ColumnDef,
  type FieldType,
  type FieldValue,
} from "@/lib/types";

const PAGE = 1000;

function revalidateContactColumns() {
  revalidatePath("/");
  revalidatePath("/iniciativa/[slug]", "page");
}

export async function getContactColumns(): Promise<ColumnDef[]> {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("contact_columns")
    .select("*")
    .order("position", { ascending: true });
  if (error) throw new Error(error.message);
  return (data as (ColumnDef & { options: string[] | null })[]).map((c) => ({
    key: c.key,
    label: c.label,
    type: c.type,
    options: c.options ?? undefined,
    position: c.position,
    hidden: c.hidden,
    builtin: c.builtin,
  }));
}

async function getColumn(key: string): Promise<ColumnDef> {
  const col = (await getContactColumns()).find((c) => c.key === key);
  if (!col) throw new Error("unknown column");
  return col;
}

function cleanOptions(options: string[] | undefined) {
  return Array.from(
    new Set((options ?? []).map((o) => o.trim()).filter(Boolean)),
  );
}

// Reads every contact in pages (PostgREST caps a response at ~1000 rows).
async function forEachContact(
  select: string,
  fn: (row: Record<string, unknown>) => Promise<void>,
) {
  const supabase = createServerSupabaseClient();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("contacts")
      .select(select)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as unknown as Record<string, unknown>[];
    for (const row of rows) await fn(row);
    if (rows.length < PAGE) break;
  }
}

export async function addContactColumn(input: {
  label: string;
  type: FieldType;
  options?: string[];
}): Promise<ColumnDef> {
  const columns = await getContactColumns();
  const def = fieldDefSchema.parse({
    key: slugifyFieldKey(input.label, columns),
    label: input.label,
    type: input.type,
    options: isOptionType(input.type) ? cleanOptions(input.options) : undefined,
  });
  const position = Math.max(-1, ...columns.map((c) => c.position)) + 1;

  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("contact_columns").insert({
    key: def.key,
    label: def.label,
    type: def.type,
    options: def.options ?? null,
    position,
  });
  if (error) throw new Error(error.message);

  revalidateContactColumns();
  return { ...def, position, hidden: false, builtin: false };
}

// `renames` maps an old option to its new name; options that are in the
// column today but not in `options` (and not renamed) are deleted, and every
// contact value pointing at them is cleared.
export async function updateContactColumn(
  key: string,
  patch: {
    label?: string;
    type?: FieldType;
    options?: string[];
    renames?: Record<string, string>;
    hidden?: boolean;
  },
) {
  const current = await getColumn(key);
  const supabase = createServerSupabaseClient();

  const type = current.builtin ? current.type : (patch.type ?? current.type);
  const options = isOptionType(type)
    ? cleanOptions(patch.options ?? current.options)
    : undefined;
  const next = fieldDefSchema.parse({
    key,
    label: patch.label ?? current.label,
    type,
    options,
  });

  const renames = patch.renames ?? {};
  const removed = (current.options ?? []).filter(
    (o) => !(next.options ?? []).includes(o) && !(o in renames),
  );
  const optionsChanged =
    isOptionType(current.type) &&
    (Object.keys(renames).length > 0 || removed.length > 0);

  if (optionsChanged && current.builtin) {
    if (key === "segments") {
      const touched = [...Object.keys(renames), ...removed];
      for (const o of touched) {
        const { data, error } = await supabase
          .from("contacts")
          .select("id, segments")
          .contains("segments", [o]);
        if (error) throw new Error(error.message);
        for (const row of data ?? []) {
          const segments = (row.segments as string[])
            .map((s) => renames[s] ?? s)
            .filter((s) => !removed.includes(s));
          const { error: updateError } = await supabase
            .from("contacts")
            .update({ segments: Array.from(new Set(segments)) })
            .eq("id", row.id);
          if (updateError) throw new Error(updateError.message);
        }
      }
    }
  } else if (!current.builtin && (optionsChanged || type !== current.type)) {
    await forEachContact("id, custom", async (row) => {
      const custom = (row.custom ?? {}) as Record<string, FieldValue>;
      const value = custom[key];
      if (value === undefined || value === null) return;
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
      if (JSON.stringify(migrated) === JSON.stringify(value)) return;
      const { error } = await supabase
        .from("contacts")
        .update({ custom: { ...custom, [key]: migrated } })
        .eq("id", row.id);
      if (error) throw new Error(error.message);
    });
  }

  const { error } = await supabase
    .from("contact_columns")
    .update({
      label: next.label,
      type: next.type,
      options: next.options ?? null,
      ...(patch.hidden !== undefined && { hidden: patch.hidden }),
    })
    .eq("key", key);
  if (error) throw new Error(error.message);

  revalidateContactColumns();
}

// Built-in columns are only hidden (their data lives in real contacts
// columns); custom ones are deleted. Values already saved in contacts.custom
// stay in place, just no longer shown.
export async function removeContactColumn(key: string) {
  const current = await getColumn(key);
  const supabase = createServerSupabaseClient();
  const { error } = current.builtin
    ? await supabase
        .from("contact_columns")
        .update({ hidden: true })
        .eq("key", key)
    : await supabase.from("contact_columns").delete().eq("key", key);
  if (error) throw new Error(error.message);

  revalidateContactColumns();
}

// Sets one custom column value of one contact, validated against the
// column definition and merged into the existing `custom` object.
export async function updateCustomValue(
  contactId: string,
  key: string,
  value: unknown,
): Promise<FieldValue> {
  const def = await getColumn(key);
  if (def.builtin) throw new Error("not a custom column");
  const parsed = parseFieldValue(def, value);

  const supabase = createServerSupabaseClient();
  const { data: row, error: readError } = await supabase
    .from("contacts")
    .select("custom")
    .eq("id", contactId)
    .single();
  if (readError) throw new Error(readError.message);

  const { error } = await supabase
    .from("contacts")
    .update({ custom: { ...row.custom, [key]: parsed } })
    .eq("id", contactId);
  if (error) throw new Error(error.message);

  revalidateContactColumns();
  return parsed;
}
