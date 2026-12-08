// Quick checks for the filter engine: npx tsx scripts/test-filters.ts
import assert from "node:assert/strict";
import { applyFilters, pruneConditions } from "../lib/filters/engine";
import type { FilterCondition, FilterField } from "../lib/filters/types";
import type { FieldValue } from "../lib/types";
import { todayIso } from "../lib/due-date";

type Row = Record<string, FieldValue>;
const fields: FilterField<Row>[] = [
  { id: "name", label: "Nombre", type: "text", get: (r) => r.name },
  { id: "n", label: "N", type: "number", get: (r) => r.n },
  { id: "d", label: "D", type: "date", get: (r) => r.d as string },
  { id: "b", label: "B", type: "boolean", get: (r) => r.b },
  { id: "s", label: "S", type: "select", options: ["a", "b"], get: (r) => r.s },
  { id: "m", label: "M", type: "multiselect", options: ["x", "y", "z"], get: (r) => r.m },
];
const rows: Row[] = [
  { name: "Ana", n: 5, d: "2020-01-01", b: true, s: "a", m: ["x", "y"] },
  { name: "Bob", n: 10, d: "2999-01-01", b: false, s: "b", m: ["z"] },
  { name: null, n: null, d: null, b: null, s: null, m: null },
];
let i = 0;
const c = (field: string, op: FilterCondition["op"], value: FilterCondition["value"] = ""): FilterCondition => ({ id: String(i++), field, op, value });
const names = (cs: FilterCondition[]) => applyFilters(rows, cs, fields).map((r) => r.name);

assert.deepEqual(names([c("name", "contains", "an")]), ["Ana"]);
assert.deepEqual(names([c("name", "not_contains", "an")]), ["Bob", null]);
assert.deepEqual(names([c("name", "empty")]), [null]);
assert.deepEqual(names([c("n", "gt", "5")]), ["Bob"]);
assert.deepEqual(names([c("n", "between", ["1", "6"])]), ["Ana"]);
assert.deepEqual(names([c("n", "neq", "5")]), ["Bob", null]);
assert.deepEqual(names([c("d", "before", "2021-01-01")]), ["Ana"]);
assert.deepEqual(names([c("d", "overdue")]), ["Ana"]);
assert.ok(todayIso() > "2020-01-01");
assert.deepEqual(names([c("b", "is_true")]), ["Ana"]);
assert.deepEqual(names([c("b", "is_false")]), ["Bob", null]);
assert.deepEqual(names([c("s", "in", ["a"])]), ["Ana"]);
assert.deepEqual(names([c("s", "not_in", ["a"])]), ["Bob", null]);
assert.deepEqual(names([c("m", "has_all", ["x", "y"])]), ["Ana"]);
assert.deepEqual(names([c("m", "has_any", ["y", "z"])]), ["Ana", "Bob"]);
assert.deepEqual(names([c("m", "has_none", ["x"])]), ["Bob", null]);
assert.deepEqual(names([c("m", "empty")]), [null]);
// incomplete conditions match everything; multiple conditions are ANDed
assert.equal(names([c("s", "in", [])]).length, 3);
assert.deepEqual(names([c("n", "gte", "5"), c("s", "in", ["a"])]), ["Ana"]);
// pruning
const pruned = pruneConditions(
  [c("gone", "eq", "x"), c("s", "in", ["a", "removed"]), c("n", "contains", "1")],
  fields,
);
assert.equal(pruned.length, 1);
assert.deepEqual(pruned[0].value, ["a"]);
console.log("filters ok");
