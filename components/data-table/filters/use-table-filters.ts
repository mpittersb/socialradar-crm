"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { pruneConditions } from "@/lib/filters/engine";
import { OPS_BY_TYPE, defaultValue } from "@/lib/filters/operators";
import type { FilterCondition, FilterField } from "@/lib/filters/types";
import { readConditionsFromUrl, writeConditionsToUrl } from "@/lib/filters/url";

// What <FilterBar> needs to know about a field (no row getter).
export type FilterFieldMeta = Pick<
  FilterField<unknown>,
  "id" | "label" | "type" | "options"
>;

export interface TableFilters {
  fields: FilterFieldMeta[];
  conditions: FilterCondition[];
  setConditions: (next: FilterCondition[]) => void;
  // Condition whose editor popover is open (a new one opens right away).
  openId: string | null;
  setOpenId: (id: string | null) => void;
  // Adds a condition for the field and opens its editor.
  addFor: (fieldId: string) => void;
}

let nextConditionId = 0;

// Filter state for one table. Conditions live in the URL (?f=) so a filtered
// view survives reloads and column edits (which remount the table), and are
// pruned against `fields` whenever a column is deleted, retyped or loses an
// option. `fields` must be memoized by the caller.
export function useTableFilters<Row>(
  fields: FilterField<Row>[],
  // Called whenever the user changes the conditions (e.g. to reset paging).
  onChange?: () => void,
): TableFilters {
  const [raw, setRaw] = useState<FilterCondition[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  // The URL is only readable on the client; reading it after mount keeps the
  // server render and hydration identical.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRaw(readConditionsFromUrl());
    setHydrated(true);
  }, []);

  const conditions = useMemo(() => pruneConditions(raw, fields), [raw, fields]);

  useEffect(() => {
    if (hydrated) writeConditionsToUrl(conditions);
  }, [hydrated, conditions]);

  const setConditions = useCallback(
    (next: FilterCondition[]) => {
      setRaw(next);
      onChange?.();
    },
    [onChange],
  );

  const addFor = useCallback(
    (fieldId: string) => {
      const field = fields.find((f) => f.id === fieldId);
      if (!field) return;
      const op = OPS_BY_TYPE[field.type][0];
      const condition: FilterCondition = {
        id: `c${nextConditionId++}`,
        field: field.id,
        op,
        value: defaultValue(field.type, op),
      };
      // Functional update keeps addFor stable across condition changes, so
      // column definitions that capture it don't rebuild on every filter edit.
      setRaw((prev) => [...prev, condition]);
      onChange?.();
      setOpenId(condition.id);
    },
    [fields, onChange],
  );

  return {
    fields,
    conditions,
    setConditions,
    openId,
    setOpenId,
    addFor,
  };
}
