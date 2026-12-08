"use client";

import { format } from "date-fns";
import { toast } from "sonner";
import { DatePicker } from "@/components/date-picker";
import { EditableCell } from "@/components/editable-cell";
import { MultiCombobox } from "@/components/multi-combobox";
import { OptionPicker } from "@/components/option-picker";
import { NotesCell } from "@/components/notes-cell";
import { Checkbox } from "@/components/ui/checkbox";
import { dueDateColorClass } from "@/lib/due-date";
import type { FieldDef, FieldValue } from "@/lib/types";
import { cn } from "@/lib/utils";

// Renders the right editor for a custom field, based on its definition.
// `onCommit` receives the already-typed value (null when cleared).
export function FieldCell({
  def,
  value,
  onCommit,
  className,
}: {
  def: FieldDef;
  value: FieldValue | undefined;
  onCommit: (next: FieldValue) => void;
  // Applied to the bordered controls (date, select) so the table can render
  // them borderless until hovered, like the contacts table pickers.
  className?: string;
}) {
  switch (def.type) {
    case "follow_up":
      // Read-only: `value` is the soonest pending follow-up's date, computed
      // by the table from the follow-ups (nothing is stored).
      return typeof value === "string" ? (
        <div
          className={cn(
            "flex h-8 items-center px-2",
            dueDateColorClass(value),
          )}
        >
          {format(new Date(`${value}T00:00:00`), "dd/MM/yyyy")}
        </div>
      ) : null;
    case "text":
      return (
        <EditableCell
          value={typeof value === "string" ? value : ""}
          onCommit={(next) => onCommit(next.trim() || null)}
        />
      );
    case "longtext":
      return (
        <NotesCell
          value={typeof value === "string" ? value : null}
          onCommit={(next) => onCommit(next.trim() || null)}
        />
      );
    case "number":
      return (
        <EditableCell
          value={typeof value === "number" ? String(value) : ""}
          onCommit={(next) => {
            const trimmed = next.trim().replace(",", ".");
            if (!trimmed) return onCommit(null);
            const n = Number(trimmed);
            if (!Number.isFinite(n)) {
              toast.error("Introduce un número válido");
              return;
            }
            onCommit(n);
          }}
        />
      );
    case "date":
      return (
        <DatePicker
          value={typeof value === "string" ? value : ""}
          onChange={(next) => onCommit(next || null)}
          className={cn("h-8", className)}
        />
      );
    case "boolean":
      return (
        <div className="flex h-8 items-center px-2">
          <Checkbox
            checked={value === true}
            onCheckedChange={(checked) => onCommit(checked === true)}
          />
        </div>
      );
    case "select":
      return (
        <OptionPicker
          value={typeof value === "string" ? value : null}
          options={def.options ?? []}
          onChange={onCommit}
          className={className}
        />
      );
    case "multiselect":
      return (
        <MultiCombobox
          value={Array.isArray(value) ? value : []}
          options={def.options ?? []}
          onChange={(next) => onCommit(next.length > 0 ? next : null)}
          className={cn("h-8 flex-nowrap overflow-hidden", className)}
        />
      );
    case "url": {
      const text = typeof value === "string" ? value : "";
      return (
        <EditableCell
          value={text}
          href={/^https?:\/\//i.test(text) ? text : `https://${text}`}
          onCommit={(next) => onCommit(next.trim() || null)}
        />
      );
    }
    case "phone": {
      const text = typeof value === "string" ? value : "";
      return (
        <EditableCell
          value={text}
          href={`tel:${text.replace(/[^\d+]/g, "")}`}
          onCommit={(next) => onCommit(next.trim() || null)}
        />
      );
    }
  }
}
