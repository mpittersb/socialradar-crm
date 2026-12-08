import type { FieldValue } from "@/lib/types";

export const isEmptyValue = (v: unknown) =>
  v === null ||
  v === undefined ||
  v === "" ||
  (Array.isArray(v) && v.length === 0);

export function compareValues(a: FieldValue, b: FieldValue) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean")
    return Number(a) - Number(b);
  return String(a).localeCompare(String(b));
}

// Type-aware comparator for sorting; empty values always go last, whatever
// the direction.
export function compareForSort(a: FieldValue, b: FieldValue, dir: 1 | -1) {
  const ae = isEmptyValue(a);
  const be = isEmptyValue(b);
  if (ae || be) return Number(ae) - Number(be);
  return compareValues(a, b) * dir;
}
