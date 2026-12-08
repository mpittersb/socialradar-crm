import type { ColumnDef, Contact, FieldDef, FieldValue } from "@/lib/types";
import type { FilterField } from "./types";

// Filterable fields of a contact: every column of the contacts table (ids
// match the table column ids: the key for built-ins, "c:<key>" for custom
// ones) plus the creation date, which has no column. "Fecha de seguimiento"
// columns store nothing: they filter as dates on `getFollowUpAt`.
export function buildContactFields<Row = Contact>(
  columnDefs: ColumnDef[],
  getContact: (row: Row) => Contact,
  getFollowUpAt: (row: Row) => string | null,
): FilterField<Row>[] {
  const fromColumns = columnDefs.map((def): FilterField<Row> => {
    const id = def.builtin ? def.key : `c:${def.key}`;
    if (def.type === "follow_up") {
      return { id, label: def.label, type: "date", get: getFollowUpAt };
    }
    const base = { id, label: def.label, type: def.type, options: def.options };
    if (def.builtin) {
      return {
        ...base,
        get: (row) => getContact(row)[def.key as keyof Contact] as FieldValue,
      };
    }
    return { ...base, get: (row) => getContact(row).custom?.[def.key] };
  });
  return [
    ...fromColumns,
    {
      id: "created_at",
      label: "Creado",
      type: "date",
      get: (row) => getContact(row).created_at?.slice(0, 10),
    },
  ];
}

// Same for rows that wrap a contact plus per-initiative data ("f:<key>") and
// the initiative's follow-up date.
export function buildInitiativeFields<Row>(
  columnDefs: ColumnDef[],
  fieldDefs: FieldDef[],
  getContact: (row: Row) => Contact,
  getData: (row: Row) => Record<string, FieldValue>,
  getFollowUpAt: (row: Row) => string | null,
): FilterField<Row>[] {
  const followUpField = (id: string, label: string): FilterField<Row> => ({
    id,
    label,
    type: "date",
    get: getFollowUpAt,
  });
  return [
    ...buildContactFields(columnDefs, getContact, getFollowUpAt),
    followUpField("follow_up_at", "Seguimiento"),
    ...fieldDefs.map((def): FilterField<Row> =>
      def.type === "follow_up"
        ? followUpField(`f:${def.key}`, def.label)
        : {
            id: `f:${def.key}`,
            label: def.label,
            type: def.type,
            options: def.options,
            get: (row) => getData(row)[def.key],
          },
    ),
  ];
}
