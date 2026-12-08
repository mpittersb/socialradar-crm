import type { FieldType } from "@/lib/types";
import type { FilterCondition, FilterOp, FilterValue } from "./types";

// What kind of value editor an operator needs.
export type ValueKind =
  | "none"
  | "text"
  | "number"
  | "date"
  | "number-range"
  | "date-range"
  | "options";

export const OP_LABELS: Record<FilterOp, string> = {
  contains: "contiene",
  not_contains: "no contiene",
  eq: "es",
  neq: "no es",
  gt: "mayor que",
  gte: "mayor o igual que",
  lt: "menor que",
  lte: "menor o igual que",
  between: "entre",
  before: "antes de",
  after: "después de",
  overdue: "vencido o hoy",
  is_true: "sí",
  is_false: "no",
  in: "es alguno de",
  not_in: "no es ninguno de",
  has_any: "tiene alguno de",
  has_all: "tiene todos",
  has_none: "no tiene",
  empty: "está vacío",
  not_empty: "no está vacío",
};

const TEXT_OPS: FilterOp[] = [
  "contains",
  "not_contains",
  "eq",
  "empty",
  "not_empty",
];

const DATE_OPS: FilterOp[] = [
  "eq",
  "before",
  "after",
  "between",
  "overdue",
  "empty",
  "not_empty",
];

export const OPS_BY_TYPE: Record<FieldType, FilterOp[]> = {
  text: TEXT_OPS,
  longtext: TEXT_OPS,
  url: TEXT_OPS,
  phone: TEXT_OPS,
  number: [
    "eq",
    "neq",
    "gt",
    "gte",
    "lt",
    "lte",
    "between",
    "empty",
    "not_empty",
  ],
  date: DATE_OPS,
  follow_up: DATE_OPS,
  boolean: ["is_true", "is_false"],
  select: ["in", "not_in", "empty", "not_empty"],
  multiselect: ["has_any", "has_all", "has_none", "empty", "not_empty"],
};

export function valueKind(type: FieldType, op: FilterOp): ValueKind {
  switch (op) {
    case "empty":
    case "not_empty":
    case "overdue":
    case "is_true":
    case "is_false":
      return "none";
    case "in":
    case "not_in":
    case "has_any":
    case "has_all":
    case "has_none":
      return "options";
    case "between":
      return type === "date" ? "date-range" : "number-range";
    default:
      return type === "number" ? "number" : type === "date" ? "date" : "text";
  }
}

export function defaultValue(type: FieldType, op: FilterOp): FilterValue {
  const kind = valueKind(type, op);
  return kind === "options" || kind.endsWith("range") ? [] : "";
}

// A condition without the value its operator needs matches everything, so a
// half-built chip doesn't blank the table while it's being edited.
export function isConditionComplete(
  type: FieldType,
  c: Pick<FilterCondition, "op" | "value">,
): boolean {
  const kind = valueKind(type, c.op);
  if (kind === "none") return true;
  if (kind === "options") return Array.isArray(c.value) && c.value.length > 0;
  if (kind.endsWith("range"))
    return Array.isArray(c.value) && !!c.value[0] && !!c.value[1];
  return typeof c.value === "string" && c.value.trim() !== "";
}
