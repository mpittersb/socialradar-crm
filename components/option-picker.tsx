"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

// Radix Select items can't have an empty value; this one stands for "no value".
const NONE = "__none__";

// Single-select over a configurable option list. An empty value renders as
// an empty cell (no placeholder); the blank first item empties it again.
export function OptionPicker({
  value,
  options,
  onChange,
  formatLabel = (option) => option,
  className,
}: {
  value: string | null;
  options: readonly string[];
  onChange: (next: string | null) => void;
  formatLabel?: (option: string) => string;
  className?: string;
}) {
  return (
    <Select
      value={value ?? NONE}
      onValueChange={(next) => onChange(next === NONE ? null : next)}
    >
      <SelectTrigger
        className={cn(
          "h-8 w-full min-w-0 gap-1.5 *:data-[slot=select-value]:block *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:truncate",
          className,
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="start">
        <SelectItem value={NONE}>&nbsp;</SelectItem>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {formatLabel(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
