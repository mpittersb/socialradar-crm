export interface Contact {
  id: string;
  instagram: string | null;
  segments: string[];
  notes: string | null;
  // Values of the user-defined columns (see ColumnDef), keyed by column key.
  custom: Record<string, FieldValue>;
  person_name: string | null;
  whatsapp: string | null;
  created_at: string;
}

// Any piece of information that helps understand a contact, always inside an
// initiative. `source` is where it came from (optional).
export interface Note {
  id: string;
  contact_id: string;
  initiative_id: string;
  occurred_at: string;
  source: string | null;
  title: string | null;
  body: string | null;
  created_at: string;
}

// A follow-up task of one contact inside one initiative. Pending until
// completed_at is set.
export interface FollowUp {
  id: string;
  contact_id: string;
  initiative_id: string;
  text: string;
  due_date: string;
  completed_at: string | null;
  created_at: string;
}

// A partial update to one or many contacts inside one initiative. Every key
// is optional and only the ones present are applied ("undefined" means
// "leave as is").
export interface ContactPatch {
  note?: {
    occurred_at: string;
    source: string | null;
    title: string | null;
    body: string | null;
  };
}

export const FIELD_TYPES = [
  "text",
  "longtext",
  "number",
  "date",
  "boolean",
  "select",
  "multiselect",
  "url",
  "phone",
  // Read-only: the date of the contact's soonest pending follow-up (in the
  // initiative, or across all of them in the contacts table).
  "follow_up",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

// One custom column of an initiative. `key` is a slug generated on creation
// and never changes (it's the key of the values in ContactInitiative.data);
// renaming a field only changes `label`.
export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
}

export type FieldValue = string | number | boolean | string[] | null;

// One column of the contacts table (a row of contact_columns). Built-in
// columns map to real contacts columns and keep their type; custom ones store
// their values in contacts.custom[key].
export interface ColumnDef extends FieldDef {
  builtin: boolean;
  hidden: boolean;
  position: number;
}

export function columnOptions(columns: ColumnDef[], key: string): string[] {
  return columns.find((c) => c.key === key)?.options ?? [];
}

export function columnLabel(
  columns: ColumnDef[],
  key: string,
  fallback: string,
): string {
  return columns.find((c) => c.key === key)?.label ?? fallback;
}

export const TYPE_LABELS: Record<FieldType, string> = {
  text: "Texto",
  longtext: "Texto largo",
  number: "Número",
  date: "Fecha",
  boolean: "Sí / No",
  select: "Selección",
  multiselect: "Multi-selección",
  url: "URL",
  phone: "Teléfono",
  follow_up: "Fecha de seguimiento",
};

export const isOptionType = (type: FieldType) =>
  type === "select" || type === "multiselect";

export interface Initiative {
  id: string;
  name: string;
  // URL segment (/iniciativa/<slug>), from the name at creation; stable.
  slug: string;
  description: string | null;
  status: string;
  field_defs: FieldDef[];
  // Contact columns (contact_columns keys) the initiative's table shows.
  contact_column_keys: string[];
  created_at: string;
}

export interface ContactInitiative {
  contact_id: string;
  initiative_id: string;
  data: Record<string, FieldValue>;
  created_at: string;
}

export const INITIATIVE_STATUS_OPTIONS = ["active", "paused", "done"] as const;

export const NOTE_SOURCE_OPTIONS = [
  "Instagram",
  "Whatsapp",
  "Llamada",
  "Email",
  "Presencial",
  "Otra persona",
] as const;

export const SEGMENTS = [
  "Organizadores",
  "Relaciones Públicas",
  "DJs",
  "Academias",
  "Artistas",
  "Locales",
  "Competidores",
  "Agencias",
] as const;

// Display-only: capitalizes the first letter of each word/hyphen-segment
// without touching the rest, so stored values like "research" or acronyms
// like "RRPP" render consistently ("Research", "RRPP") without altering
// the underlying value used for filtering/matching.
export function capitalizeWords(value: string) {
  return value.replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase());
}

export function instagramUrl(handle: string) {
  return `https://www.instagram.com/${handle}/`;
}

// Instagram's "message me" link: opens the DM composer with this account
// directly (in the app, when installed) instead of the profile page.
export function instagramDmUrl(handle: string) {
  return `https://ig.me/m/${handle}`;
}

// wa.me only accepts digits (country code + number, no "+" or separators).
export function whatsappUrl(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}`;
}

// Display-only formatting: numbers are stored as plain digits and rendered
// as "+<country code> 000 00 00 00" (last 9 digits grouped 3-2-2-2, the
// standard Spanish phone layout; anything before that is the country code).
export function formatWhatsapp(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return phone;
  const local = digits.length > 9 ? digits.slice(-9) : digits;
  const country = digits.length > 9 ? digits.slice(0, -9) : null;
  const groups: string[] = [];
  let i = 0;
  for (const size of [3, 2, 2, 2]) {
    if (i >= local.length) break;
    groups.push(local.slice(i, i + size));
    i += size;
  }
  if (i < local.length) groups.push(local.slice(i));
  const formatted = groups.join(" ");
  return country ? `+${country} ${formatted}` : formatted;
}
