"use server";

import { revalidatePath } from "next/cache";
import type { Note } from "@/lib/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function createAccount(input: {
  instagram: string | null;
  segments: string[];
  person_name: string | null;
  whatsapp: string | null;
  notes: string | null;
}) {
  const supabase = createServerSupabaseClient();
  const { data, error } = await supabase
    .from("contacts")
    .insert({
      instagram: input.instagram,
      segments: input.segments,
      person_name: input.person_name,
      whatsapp: input.whatsapp,
      notes: input.notes,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  revalidatePath("/");
  return data;
}

export async function updateInstagram(id: string, instagram: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("contacts")
    .update({ instagram: instagram || null })
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function updateSegments(id: string, segments: string[]) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("contacts")
    .update({ segments })
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function updatePersonName(id: string, personName: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("contacts")
    .update({ person_name: personName })
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function updateWhatsapp(id: string, whatsapp: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("contacts")
    .update({ whatsapp })
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function updateNotes(id: string, notes: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("contacts")
    .update({ notes })
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function deleteAccount(id: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase
    .from("contacts")
    .delete()
    .eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/");
}

// Notes of a contact across all its initiatives (or just one), newest first.
export async function getNotes(contactId: string, initiativeId?: string) {
  const supabase = createServerSupabaseClient();
  let query = supabase
    .from("notes")
    .select("*, initiatives(name)")
    .eq("contact_id", contactId)
    .order("occurred_at", { ascending: false })
    .order("created_at", { ascending: false });
  if (initiativeId) query = query.eq("initiative_id", initiativeId);
  const { data, error } = await query;

  if (error) throw new Error(error.message);

  return data as unknown as (Note & { initiatives: { name: string } })[];
}

export async function bulkDeleteAccounts(ids: string[]) {
  if (ids.length === 0) return;
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("contacts").delete().in("id", ids);

  if (error) throw new Error(error.message);

  revalidatePath("/");
}

export async function deleteNote(id: string) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("notes").delete().eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/iniciativa/[slug]", "page");
}

export async function updateNote(
  id: string,
  note: {
    occurred_at: string;
    source: string | null;
    title: string | null;
    body: string | null;
  },
) {
  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("notes").update(note).eq("id", id);

  if (error) throw new Error(error.message);

  revalidatePath("/iniciativa/[slug]", "page");
}
