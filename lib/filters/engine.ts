import { todayIso } from "@/lib/due-date";
import type { FieldValue } from "@/lib/types";
import { isEmptyValue } from "./compare";
import { OPS_BY_TYPE, isConditionComplete, valueKind } from "./operators";
import type { FilterCondition, FilterField } from "./types";

const asList = (v: FieldValue | undefined): string[] =>
  Array.isArray(v) ? v : isEmptyValue(v) ? [] : [String(v)];

const asNumber = (v: FieldValue | undefined) =>
  typeof v === "number"
    ? v
    : v === null || v === undefined || v === ""
      ? NaN
      : Number(v);

function matches<Row>(
  row: Row,
  c: FilterCondition,
  field: FilterField<Row>,
): boolean {
  const raw = field.get(row);
  const value = c.value;
  switch (c.op) {
    case "empty":
      return field.type === "boolean" ? raw !== true : isEmptyValue(raw);
    case "not_empty":
      return !isEmptyValue(raw);
    case "is_true":
      return raw === true;
    case "is_false":
      return raw !== true;
    case "overdue":
      return typeof raw === "string" && raw !== "" && raw <= todayIso();
    case "contains":
    case "not_contains": {
      const hit = String(raw ?? "")
        .toLowerCase()
        .includes(String(value).trim().toLowerCase());
      return c.op === "contains" ? hit : !hit;
    }
    case "in":
      return asList(raw).some((v) => (value as string[]).includes(v));
    case "not_in":
      return !asList(raw).some((v) => (value as string[]).includes(v));
    case "has_any":
      return (value as string[]).some((v) => asList(raw).includes(v));
    case "has_all":
      return (value as string[]).every((v) => asList(raw).includes(v));
    case "has_none":
      return !(value as string[]).some((v) => asList(raw).includes(v));
  }

  // eq / neq / gt / gte / lt / lte / before / after / between
  if (isEmptyValue(raw)) return c.op === "neq";
  if (field.type === "number") {
    const n = asNumber(raw);
    const [lo, hi] = Array.isArray(value)
      ? [Number(value[0]), Number(value[1])]
      : [Number(value), NaN];
    switch (c.op) {
      case "eq":
        return n === lo;
      case "neq":
        return n !== lo;
      case "gt":
        return n > lo;
      case "gte":
        return n >= lo;
      case "lt":
        return n < lo;
      case "lte":
        return n <= lo;
      case "between":
        return n >= Math.min(lo, hi) && n <= Math.max(lo, hi);
    }
    return true;
  }
  // date ("yyyy-MM-dd", so string comparison is chronological) and text
  const s = String(raw);
  const v = Array.isArray(value) ? "" : value;
  switch (c.op) {
    case "eq":
      return field.type === "date"
        ? s === v
        : s.toLowerCase() === v.trim().toLowerCase();
    case "before":
      return s < v;
    case "after":
      return s > v;
    case "between": {
      const [a, b] = value as string[];
      return s >= (a < b ? a : b) && s <= (a < b ? b : a);
    }
  }
  return true;
}

export function applyFilters<Row>(
  rows: Row[],
  conditions: FilterCondition[],
  fields: FilterField<Row>[],
): Row[] {
  const byId = new Map(fields.map((f) => [f.id, f]));
  const active = conditions.flatMap((c) => {
    const field = byId.get(c.field);
    return field && isConditionComplete(field.type, c) ? [{ c, field }] : [];
  });
  if (active.length === 0) return rows;
  return rows.filter((row) =>
    active.every(({ c, field }) => matches(row, c, field)),
  );
}

// Drops conditions that no longer make sense after a column was deleted, had
// its type changed, or lost an option; keeps everything else untouched (same
// array when nothing changed).
export function pruneConditions<Row>(
  conditions: FilterCondition[],
  fields: FilterField<Row>[],
): FilterCondition[] {
  const byId = new Map(fields.map((f) => [f.id, f]));
  let changed = false;
  const next: FilterCondition[] = [];
  for (const c of conditions) {
    const field = byId.get(c.field);
    if (!field || !OPS_BY_TYPE[field.type].includes(c.op)) {
      changed = true;
      continue;
    }
    if (valueKind(field.type, c.op) === "options" && field.options) {
      const kept = (c.value as string[]).filter((v) =>
        field.options!.includes(v),
      );
      if (kept.length !== c.value.length) {
        changed = true;
        next.push({ ...c, value: kept });
        continue;
      }
    }
    next.push(c);
  }
  return changed ? next : conditions;
}
