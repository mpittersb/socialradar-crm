// Global table filters.
//
// To make a new table filterable, build a FilterField[] describing its
// columns (id, label, FieldType, options and a getter for the row's value),
// then call useTableFilters(fields, rows) and render <FilterBar>. Nothing else
// is table-specific: operators and value editors are derived from the type.
import type { FieldType, FieldValue } from "@/lib/types";

export interface FilterField<Row> {
  // Stable id; by convention the same as the table column id.
  id: string;
  label: string;
  type: FieldType;
  options?: string[];
  get: (row: Row) => FieldValue | undefined;
}

export type FilterOp =
  | "contains"
  | "not_contains"
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "between"
  | "before"
  | "after"
  | "overdue"
  | "is_true"
  | "is_false"
  | "in"
  | "not_in"
  | "has_any"
  | "has_all"
  | "has_none"
  | "empty"
  | "not_empty";

// Always strings (numbers are parsed when evaluated) so conditions serialize
// to the URL as-is. Lists are option lists, or [from, to] for "between".
export type FilterValue = string | string[];

export interface FilterCondition {
  id: string;
  field: string;
  op: FilterOp;
  value: FilterValue;
}
