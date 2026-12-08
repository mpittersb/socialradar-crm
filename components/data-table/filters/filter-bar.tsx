"use client";

import { Check, ListFilter, X } from "lucide-react";
import { TYPE_ICONS } from "@/components/data-table/column-header-menu";
import { DatePicker } from "@/components/date-picker";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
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
  OPS_BY_TYPE,
  OP_LABELS,
  defaultValue,
  isConditionComplete,
  valueKind,
} from "@/lib/filters/operators";
import type {
  FilterCondition,
  FilterOp,
  FilterValue,
} from "@/lib/filters/types";
import { capitalizeWords } from "@/lib/types";
import type { FilterFieldMeta, TableFilters } from "./use-table-filters";

const formatDate = (iso: string) => iso.split("-").reverse().join("/");

function summarize(field: FilterFieldMeta, c: FilterCondition) {
  const kind = valueKind(field.type, c.op);
  if (kind === "none") return "";
  if (!isConditionComplete(field.type, c)) return "…";
  const v = c.value;
  if (kind === "options")
    return (v as string[]).map(capitalizeWords).join(", ");
  if (kind === "number-range")
    return `${(v as string[])[0]} – ${(v as string[])[1]}`;
  if (kind === "date-range")
    return `${formatDate((v as string[])[0])} – ${formatDate((v as string[])[1])}`;
  if (kind === "date") return formatDate(v as string);
  return v as string;
}

function OptionsEditor({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <Command className="-mx-1 w-[calc(100%+0.5rem)] bg-transparent">
      {options.length > 6 && <CommandInput placeholder="Buscar..." />}
      <CommandList>
        <CommandEmpty>Sin resultados.</CommandEmpty>
        <CommandGroup>
          {options.map((option) => {
            const selected = value.includes(option);
            return (
              <CommandItem
                key={option}
                value={option}
                onSelect={() =>
                  onChange(
                    options.filter((o) =>
                      o === option ? !selected : value.includes(o),
                    ),
                  )
                }
              >
                <Check className={selected ? "size-4" : "size-4 opacity-0"} />
                {capitalizeWords(option)}
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

function ValueEditor({
  field,
  condition,
  onChange,
}: {
  field: FilterFieldMeta;
  condition: FilterCondition;
  onChange: (value: FilterValue) => void;
}) {
  const kind = valueKind(field.type, condition.op);
  const list = Array.isArray(condition.value) ? condition.value : [];
  const text = typeof condition.value === "string" ? condition.value : "";
  switch (kind) {
    case "none":
      return null;
    case "text":
    case "number":
      return (
        <Input
          autoFocus
          type={kind === "number" ? "number" : "text"}
          inputMode={kind === "number" ? "decimal" : undefined}
          value={text}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Valor"
          className="h-8"
        />
      );
    case "date":
      return <DatePicker value={text} onChange={onChange} className="h-8" />;
    case "number-range":
      return (
        <div className="flex items-center gap-1.5">
          {[0, 1].map((i) => (
            <Input
              key={i}
              type="number"
              inputMode="decimal"
              value={list[i] ?? ""}
              onChange={(e) => {
                const next = [list[0] ?? "", list[1] ?? ""];
                next[i] = e.target.value;
                onChange(next);
              }}
              placeholder={i === 0 ? "Desde" : "Hasta"}
              className="h-8"
            />
          ))}
        </div>
      );
    case "date-range":
      return (
        <div className="grid gap-1.5">
          {[0, 1].map((i) => (
            <DatePicker
              key={i}
              value={list[i] ?? ""}
              placeholder={i === 0 ? "Desde" : "Hasta"}
              onChange={(v) => {
                const next = [list[0] ?? "", list[1] ?? ""];
                next[i] = v;
                onChange(next);
              }}
              className="h-8"
            />
          ))}
        </div>
      );
    case "options":
      return (
        <OptionsEditor
          options={field.options ?? []}
          value={list}
          onChange={onChange}
        />
      );
  }
}

function ConditionChip({
  field,
  condition,
  open,
  onOpenChange,
  onChange,
  onRemove,
}: {
  field: FilterFieldMeta;
  condition: FilterCondition;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (next: FilterCondition) => void;
  onRemove: () => void;
}) {
  const Icon = TYPE_ICONS[field.type];
  const summary = summarize(field, condition);
  return (
    <div className="bg-background inline-flex h-8 max-w-xs items-center rounded-lg border">
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="hover:bg-muted flex h-full min-w-0 items-center gap-1.5 rounded-l-lg px-2 text-xs"
          >
            <Icon className="text-muted-foreground size-3.5 shrink-0" />
            <span className="shrink-0 font-medium">{field.label}</span>
            <span className="text-muted-foreground shrink-0">
              {OP_LABELS[condition.op]}
            </span>
            {summary && <span className="truncate">{summary}</span>}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="grid w-72 gap-2">
          <p className="text-muted-foreground text-xs">{field.label}</p>
          <Select
            value={condition.op}
            onValueChange={(op) =>
              onChange({
                ...condition,
                op: op as FilterOp,
                // Keep the value when the editor stays the same kind.
                value:
                  valueKind(field.type, op as FilterOp) ===
                  valueKind(field.type, condition.op)
                    ? condition.value
                    : defaultValue(field.type, op as FilterOp),
              })
            }
          >
            <SelectTrigger className="h-8 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OPS_BY_TYPE[field.type].map((op) => (
                <SelectItem key={op} value={op}>
                  {OP_LABELS[op]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ValueEditor
            key={condition.op}
            field={field}
            condition={condition}
            onChange={(value) => onChange({ ...condition, value })}
          />
        </PopoverContent>
      </Popover>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        className="mr-1 shrink-0"
        aria-label={`Quitar filtro ${field.label}`}
        onClick={onRemove}
      >
        <X />
      </Button>
    </div>
  );
}

// Add-filter button. Everything is derived from the fields' types, so it
// works for any table.
export function FilterButton({ filters }: { filters: TableFilters }) {
  const { fields, addFor } = filters;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="shrink-0">
          <ListFilter />
          Filtrar
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 p-0">
        <Command>
          <CommandInput placeholder="Buscar campo..." />
          <CommandList>
            <CommandEmpty>Sin resultados.</CommandEmpty>
            <CommandGroup>
              {fields.map((f) => {
                const Icon = TYPE_ICONS[f.type];
                return (
                  <CommandItem
                    key={f.id}
                    value={f.label}
                    onSelect={() => addFor(f.id)}
                  >
                    <Icon className="text-muted-foreground size-4" />
                    {f.label}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// One editable chip per active condition, plus a clear-all button.
export function FilterChips({ filters }: { filters: TableFilters }) {
  const { fields, conditions, setConditions, openId, setOpenId } = filters;
  const byId = new Map(fields.map((f) => [f.id, f]));
  return (
    <>
      {conditions.map((c) => {
        const field = byId.get(c.field);
        if (!field) return null;
        return (
          <ConditionChip
            key={c.id}
            field={field}
            condition={c}
            open={openId === c.id}
            onOpenChange={(open) => setOpenId(open ? c.id : null)}
            onChange={(next) =>
              setConditions(conditions.map((x) => (x.id === c.id ? next : x)))
            }
            onRemove={() =>
              setConditions(conditions.filter((x) => x.id !== c.id))
            }
          />
        );
      })}
      {conditions.length > 1 && (
        <Button
          variant="ghost"
          className="text-muted-foreground shrink-0"
          onClick={() => setConditions([])}
        >
          Limpiar
        </Button>
      )}
    </>
  );
}
