import type { FilterCondition } from "./types";

export const FILTER_PARAM = "f";

// Conditions travel in the URL as compact JSON: [[field, op, value], ...].
export function serializeConditions(conditions: FilterCondition[]): string {
  return JSON.stringify(conditions.map((c) => [c.field, c.op, c.value]));
}

export function parseConditions(raw: string | null): FilterCondition[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item, i): FilterCondition[] => {
      if (
        !Array.isArray(item) ||
        typeof item[0] !== "string" ||
        typeof item[1] !== "string"
      )
        return [];
      const value = item[2];
      const ok =
        typeof value === "string" ||
        (Array.isArray(value) && value.every((v) => typeof v === "string"));
      if (!ok) return [];
      return [
        {
          id: `url-${i}`,
          field: item[0],
          op: item[1] as FilterCondition["op"],
          value,
        },
      ];
    });
  } catch {
    return [];
  }
}

export function readConditionsFromUrl(): FilterCondition[] {
  return parseConditions(
    new URLSearchParams(window.location.search).get(FILTER_PARAM),
  );
}

export function writeConditionsToUrl(conditions: FilterCondition[]) {
  const url = new URL(window.location.href);
  if (conditions.length === 0) url.searchParams.delete(FILTER_PARAM);
  else url.searchParams.set(FILTER_PARAM, serializeConditions(conditions));
  window.history.replaceState(null, "", url);
}
