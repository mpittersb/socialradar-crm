"use client";

import { MessageCircle, PanelRight } from "lucide-react";
import type { DataTableColumn } from "@/components/data-table/data-table";
import { EditableCell } from "@/components/editable-cell";
import { FieldCell } from "@/components/initiatives/field-cell";
import { NotesCell } from "@/components/notes-cell";
import { SegmentsPicker } from "@/components/segments-picker";
import { Button } from "@/components/ui/button";
import {
  columnOptions,
  formatWhatsapp,
  instagramDmUrl,
  whatsappUrl,
  type ColumnDef,
  type Contact,
  type FieldType,
  type FieldValue,
} from "@/lib/types";

export const BORDERLESS =
  "border-transparent hover:border-input data-[state=open]:border-input";

export const FIELD_WIDTH: Record<FieldType, number> = {
  text: 200,
  longtext: 220,
  number: 130,
  date: 150,
  boolean: 100,
  select: 180,
  multiselect: 220,
  url: 200,
  phone: 180,
  follow_up: 150,
};

// Column id of a contacts-table column: the key for built-ins, "c:<key>" for
// custom ones (same ids as the filter fields, so sorting finds them).
export const contactColumnId = (def: ColumnDef) =>
  def.builtin ? def.key : `c:${def.key}`;

export interface ContactColumnHandlers {
  onPersonName: (id: string, next: string) => void;
  onInstagram: (id: string, next: string) => void;
  onWhatsapp: (id: string, next: string) => void;
  onSegments: (id: string, next: string[]) => void;
  onNotes: (id: string, next: string) => void;
  onCustom: (id: string, key: string, value: FieldValue) => void;
  onOpenContact: (id: string) => void;
}

// Cells of every contacts-table column, keyed by column key, for any row that
// holds a contact (the contacts table itself, or an initiative's rows). Edits
// always go to the contact. Labels and headers are left to the caller.
export function buildContactColumns<Row>(
  columnDefs: ColumnDef[],
  getContact: (row: Row) => Contact,
  getFollowUpAt: (row: Row) => string | null,
  h: ContactColumnHandlers,
): Map<string, DataTableColumn<Row>> {
  const segmentOptions = columnOptions(columnDefs, "segments");
  const builtins: Record<string, Omit<DataTableColumn<Row>, "id" | "label">> =
    {
      person_name: {
        width: 220,
        sortable: true,
        sticky: true,
        cellClassName: "group/cell",
        cell: (row) => {
          const c = getContact(row);
          return (
            <div className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <EditableCell
                  key={c.id}
                  value={c.person_name ?? ""}
                  onCommit={(v) => h.onPersonName(c.id, v)}
                  placeholder=""
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="hidden shrink-0 text-muted-foreground group-hover/cell:inline-flex"
                title="Abrir contacto"
                aria-label="Abrir contacto"
                onClick={() => h.onOpenContact(c.id)}
              >
                <PanelRight className="size-4" />
              </Button>
            </div>
          );
        },
      },
      instagram: {
        width: 215,
        sortable: true,
        cellClassName: "group/cell font-medium",
        cell: (row) => {
          const c = getContact(row);
          return (
            <div className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <EditableCell
                  key={c.id}
                  value={c.instagram ?? ""}
                  onCommit={(v) => h.onInstagram(c.id, v)}
                  placeholder="usuario"
                />
              </div>
              {c.instagram && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="hidden shrink-0 text-muted-foreground group-hover/cell:inline-flex"
                  title="Enviar mensaje por Instagram"
                  aria-label="Enviar mensaje por Instagram"
                  onClick={() =>
                    window.open(
                      instagramDmUrl(c.instagram ?? ""),
                      "_blank",
                      "noopener,noreferrer",
                    )
                  }
                >
                  <MessageCircle className="size-4" />
                </Button>
              )}
            </div>
          );
        },
      },
      whatsapp: {
        width: 215,
        cellClassName: "group/cell",
        cell: (row) => {
          const c = getContact(row);
          return (
            <div className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <EditableCell
                  key={c.id}
                  value={c.whatsapp ?? ""}
                  onCommit={(v) => h.onWhatsapp(c.id, v)}
                  placeholder=""
                  displayValue={
                    c.whatsapp ? formatWhatsapp(c.whatsapp) : undefined
                  }
                />
              </div>
              {c.whatsapp && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="hidden shrink-0 text-muted-foreground group-hover/cell:inline-flex"
                  title="Enviar mensaje por Whatsapp"
                  aria-label="Enviar mensaje por Whatsapp"
                  onClick={() =>
                    window.open(
                      whatsappUrl(c.whatsapp ?? ""),
                      "_blank",
                      "noopener,noreferrer",
                    )
                  }
                >
                  <MessageCircle className="size-4" />
                </Button>
              )}
            </div>
          );
        },
      },
      segments: {
        width: 140,
        sortable: true,
        cell: (row) => {
          const c = getContact(row);
          return (
            <SegmentsPicker
              value={c.segments}
              options={segmentOptions}
              onChange={(next) => h.onSegments(c.id, next)}
              className={`${BORDERLESS} h-8 flex-nowrap overflow-hidden`}
            />
          );
        },
      },
      notes: {
        width: 220,
        cell: (row) => {
          const c = getContact(row);
          return (
            <NotesCell
              key={c.id}
              value={c.notes}
              onCommit={(v) => h.onNotes(c.id, v)}
            />
          );
        },
      },
    };

  const columns = new Map<string, DataTableColumn<Row>>();
  for (const def of columnDefs) {
    const id = contactColumnId(def);
    if (def.builtin) {
      const base = builtins[def.key];
      if (base) columns.set(def.key, { ...base, id, label: def.label });
      continue;
    }
    columns.set(def.key, {
      id,
      label: def.label,
      width: FIELD_WIDTH[def.type],
      sortable: true,
      cell: (row) => {
        const c = getContact(row);
        return (
          <FieldCell
            // Cells with local draft state reset when a recycled row slot
            // shows a different contact.
            key={c.id}
            def={def}
            value={
              def.type === "follow_up"
                ? getFollowUpAt(row)
                : c.custom?.[def.key]
            }
            onCommit={(next) => h.onCustom(c.id, def.key, next)}
            className={BORDERLESS}
          />
        );
      },
    });
  }
  return columns;
}
