"use client";

import { useState } from "react";
import {
  AlignLeft,
  Calendar,
  CalendarClock,
  CheckSquare,
  Eye,
  Hash,
  Link as LinkIcon,
  List,
  ListChecks,
  Phone,
  Plus,
  Trash2,
  Type,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { OverlayScroll } from "@/components/overlay-scroll";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FIELD_TYPES,
  isOptionType,
  TYPE_LABELS,
  type FieldDef,
  type FieldType,
} from "@/lib/types";

export const TYPE_ICONS: Record<FieldType, typeof Type> = {
  text: Type,
  longtext: AlignLeft,
  number: Hash,
  date: Calendar,
  boolean: CheckSquare,
  select: List,
  multiselect: ListChecks,
  url: LinkIcon,
  phone: Phone,
  follow_up: CalendarClock,
};

export interface ColumnPatch {
  label?: string;
  type?: FieldType;
  options?: string[];
  // old option -> new name, for options that were renamed
  renames?: Record<string, string>;
}

interface OptionDraft {
  id: number;
  orig: string | null;
  value: string;
}

let nextOptionId = 0;
const toDrafts = (options: string[] | undefined): OptionDraft[] =>
  (options ?? []).map((o) => ({ id: nextOptionId++, orig: o, value: o }));

// Form shared by "edit column" and "add column". Editing an existing column
// tracks each option's original name so renames can be migrated server-side.
function ColumnForm({
  def,
  types,
  canChangeType,
  submitLabel,
  onSubmit,
  onRemove,
  removeLabel,
  confirmRemove,
  onDone,
}: {
  def: FieldDef | null;
  types: readonly FieldType[];
  canChangeType: boolean;
  submitLabel: string;
  onSubmit: (
    patch: Required<Pick<ColumnPatch, "label" | "type">> & ColumnPatch,
  ) => Promise<void>;
  onRemove?: () => Promise<void>;
  removeLabel?: string;
  confirmRemove?: boolean;
  onDone: () => void;
}) {
  const [label, setLabel] = useState(def?.label ?? "");
  const [type, setType] = useState<FieldType>(def?.type ?? "text");
  const [options, setOptions] = useState(() => toDrafts(def?.options));
  const [newOption, setNewOption] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const addOption = () => {
    const value = newOption.trim();
    if (!value) return;
    setOptions((prev) => [...prev, { id: nextOptionId++, orig: null, value }]);
    setNewOption("");
  };

  const run = async (fn: () => Promise<void>) => {
    setPending(true);
    try {
      await fn();
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setPending(false);
    }
  };

  const submit = () => {
    if (!label.trim()) {
      toast.error("El nombre de la columna es obligatorio");
      return;
    }
    const kept = options.filter((o) => o.value.trim());
    const withPending = newOption.trim()
      ? [...kept, { id: -1, orig: null, value: newOption.trim() }]
      : kept;
    if (isOptionType(type) && withPending.length === 0) {
      toast.error("Añade al menos una opción");
      return;
    }
    const renames: Record<string, string> = {};
    for (const o of withPending) {
      if (o.orig !== null && o.orig !== o.value.trim()) {
        renames[o.orig] = o.value.trim();
      }
    }
    void run(() =>
      onSubmit({
        label: label.trim(),
        type,
        options: isOptionType(type)
          ? withPending.map((o) => o.value.trim())
          : undefined,
        renames: Object.keys(renames).length > 0 ? renames : undefined,
      }),
    );
  };

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-1.5">
        <Label className="text-xs">Nombre</Label>
        <Input
          autoFocus
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="h-8"
        />
      </div>
      <div className="grid gap-1.5">
        <Label className="text-xs">Tipo</Label>
        {canChangeType ? (
          <Select value={type} onValueChange={(v) => setType(v as FieldType)}>
            <SelectTrigger className="h-8 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {types.map((t) => {
                const Icon = TYPE_ICONS[t];
                return (
                  <SelectItem key={t} value={t}>
                    <Icon className="size-4" />
                    {TYPE_LABELS[t]}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        ) : (
          <p className="text-muted-foreground text-sm">{TYPE_LABELS[type]}</p>
        )}
      </div>
      {isOptionType(type) && (
        <div className="grid gap-1.5">
          <Label className="text-xs">Opciones</Label>
          <OverlayScroll className="max-h-56">
            <div className="grid gap-1 pr-2">
              {options.map((o) => (
                <div key={o.id} className="flex items-center gap-1">
                  <Input
                    value={o.value}
                    onChange={(e) =>
                      setOptions((prev) =>
                        prev.map((p) =>
                          p.id === o.id ? { ...p, value: e.target.value } : p,
                        ),
                      )
                    }
                    className="h-8"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Quitar ${o.value}`}
                    onClick={() =>
                      setOptions((prev) => prev.filter((p) => p.id !== o.id))
                    }
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          </OverlayScroll>
          <div className="flex items-center gap-1">
            <Input
              value={newOption}
              onChange={(e) => setNewOption(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addOption();
                }
              }}
              placeholder="Nueva opción"
              className="h-8"
            />
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Añadir opción"
              onClick={addOption}
            >
              <Plus className="size-4" />
            </Button>
          </div>
          {def && options.length < (def.options?.length ?? 0) && (
            <p className="text-muted-foreground text-xs">
              Las opciones quitadas se vaciarán en los registros que las usen.
            </p>
          )}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        {onRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={pending}
            onClick={() =>
              confirmRemove ? setConfirmOpen(true) : void run(onRemove)
            }
          >
            <Trash2 className="size-4" />
            {removeLabel}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Guardando..." : submitLabel}
        </Button>
      </div>
      {onRemove && confirmRemove && (
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar columna?</AlertDialogTitle>
              <AlertDialogDescription>
                Se eliminará la columna &quot;{def?.label}&quot; y sus valores
                en todos los registros. Esta acción no se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => void run(onRemove)}
              >
                Eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </form>
  );
}

// Header label with a popover to edit the column: rename, change type (when
// allowed), edit options, and remove/hide it.
export function ColumnHeaderMenu({
  def,
  types = FIELD_TYPES,
  canChangeType,
  removeLabel,
  confirmRemove = true,
  onSave,
  onRemove,
}: {
  def: FieldDef;
  // Types offered when changing the column's type.
  types?: readonly FieldType[];
  canChangeType: boolean;
  removeLabel?: string;
  // Ask for confirmation before removing. Turn off for non-destructive
  // removals such as hiding a column.
  confirmRemove?: boolean;
  onSave: (patch: ColumnPatch) => Promise<void>;
  // Omit to hide the remove button.
  onRemove?: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const Icon = TYPE_ICONS[def.type];
  return (
    <span className="group/header inline-flex min-w-0 items-center gap-0.5">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="text-foreground hover:bg-muted -mx-1 inline-flex min-w-0 items-center gap-1.5 rounded px-1 py-0.5 text-xs"
            title="Editar columna"
          >
            <Icon className="text-muted-foreground size-3.5 shrink-0" />
            <span className="truncate">{def.label}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72">
          {/* Remounted on every open so the form starts from the saved def. */}
          {open && (
            <ColumnForm
              def={def}
              types={types}
              canChangeType={canChangeType}
              submitLabel="Guardar"
              onSubmit={onSave}
              onRemove={onRemove}
              removeLabel={removeLabel}
              confirmRemove={confirmRemove}
              onDone={() => setOpen(false)}
            />
          )}
        </PopoverContent>
      </Popover>
    </span>
  );
}

// "+ Add column" header cell content. `hidden` lists existing columns that
// aren't shown so they can be shown again, under `hiddenLabel`.
export function AddColumnButton({
  types = FIELD_TYPES,
  onCreate,
  hidden = [],
  hiddenLabel = "Columnas ocultas",
  onRestore,
}: {
  // Types offered for the new column.
  types?: readonly FieldType[];
  onCreate: (input: {
    label: string;
    type: FieldType;
    options?: string[];
  }) => Promise<void>;
  hidden?: FieldDef[];
  hiddenLabel?: string;
  onRestore?: (key: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex items-center gap-1.5 rounded px-1 py-0.5 text-xs"
        >
          <Plus className="size-3.5" />
          Añadir columna
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        {open && (
          <div className="grid gap-3">
            <ColumnForm
              def={null}
              types={types}
              canChangeType
              submitLabel="Crear columna"
              onSubmit={({ label, type, options }) =>
                onCreate({ label, type, options })
              }
              onDone={() => setOpen(false)}
            />
            {hidden.length > 0 && onRestore && (
              <div className="grid gap-1 border-t pt-2">
                <Label className="text-xs">{hiddenLabel}</Label>
                {hidden.map((h) => (
                  <Button
                    key={h.key}
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="justify-start"
                    onClick={() =>
                      void onRestore(h.key)
                        .then(() => setOpen(false))
                        .catch((err) =>
                          toast.error(
                            err instanceof Error ? err.message : "Error",
                          ),
                        )
                    }
                  >
                    <Eye className="size-4" />
                    Mostrar {h.label}
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
