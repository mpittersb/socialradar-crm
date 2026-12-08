import { z } from "zod";
import {
  FIELD_TYPES,
  INITIATIVE_STATUS_OPTIONS,
  isOptionType,
  type FieldDef,
  type FieldValue,
} from "@/lib/types";

export const fieldDefSchema = z
  .object({
    key: z.string().regex(/^[a-z0-9_]+$/),
    label: z.string().trim().min(1).max(80),
    type: z.enum(FIELD_TYPES),
    options: z.array(z.string().trim().min(1)).optional(),
  })
  .refine((f) => !isOptionType(f.type) || (f.options && f.options.length > 0), {
    message: "select fields need at least one option",
  });

export const fieldDefsSchema = z
  .array(fieldDefSchema)
  .refine((defs) => new Set(defs.map((d) => d.key)).size === defs.length, {
    message: "duplicate field keys",
  });

export const initiativeInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).nullable().optional(),
  status: z.enum(INITIATIVE_STATUS_OPTIONS).optional(),
});

export const followUpInputSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// Slug for a new field's key, unique among the initiative's existing fields.
export function slugifyFieldKey(label: string, existing: FieldDef[]) {
  const base =
    label
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "campo";
  const taken = new Set(existing.map((d) => d.key));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}_${n}`)) n += 1;
  return `${base}_${n}`;
}

// URL slug of an initiative's name ("Clases de Salsa" -> "clases-de-salsa").
// Uniqueness is handled by the caller.
export function slugifyInitiativeName(name: string) {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "iniciativa"
  );
}

// Validates a single value against its field definition. Empty values
// (null / "") are always allowed and normalised to null.
export function parseFieldValue(def: FieldDef, value: unknown): FieldValue {
  if (value === null || value === undefined || value === "") return null;
  switch (def.type) {
    case "text":
    case "longtext":
    case "url":
    case "phone":
      return z.string().parse(value);
    case "number":
      return z.number().finite().parse(value);
    case "boolean":
      return z.boolean().parse(value);
    case "date":
      return z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .parse(value);
    case "follow_up":
      // Nothing is stored: the value comes from the follow-ups.
      return null;
    case "select": {
      const v = z.string().parse(value);
      if (!def.options?.includes(v)) throw new Error("invalid option");
      return v;
    }
    case "multiselect": {
      const v = z.array(z.string()).parse(value);
      if (v.some((o) => !def.options?.includes(o)))
        throw new Error("invalid option");
      return v.length > 0 ? v : null;
    }
  }
}

// Best-effort conversion of a stored value when a column's type changes;
// anything that doesn't fit the new type is dropped (null).
export function coerceFieldValue(
  to: FieldDef,
  value: FieldValue | undefined,
): FieldValue {
  if (value === null || value === undefined) return null;
  const asList = Array.isArray(value) ? value : [String(value)];
  let candidate: unknown = value;
  switch (to.type) {
    case "text":
    case "longtext":
    case "url":
    case "phone":
      candidate = Array.isArray(value) ? value.join(", ") : String(value);
      break;
    case "number":
      candidate = typeof value === "number" ? value : Number(String(value).replace(",", "."));
      break;
    case "boolean":
      candidate = typeof value === "boolean" ? value : undefined;
      break;
    case "select":
      candidate = asList[0];
      break;
    case "multiselect":
      candidate = asList.filter((v) => to.options?.includes(v));
      break;
  }
  try {
    return parseFieldValue(to, candidate);
  } catch {
    return null;
  }
}
