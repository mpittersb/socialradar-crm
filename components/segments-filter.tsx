"use client";

import { MultiCombobox } from "@/components/multi-combobox";
import { capitalizeWords } from "@/lib/types";

// Multi-select filter: an empty selection means "all segments".
export function SegmentsFilter({
  value,
  options,
  onChange,
}: {
  value: string[];
  options: string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <MultiCombobox
      value={value}
      options={options}
      onChange={onChange}
      placeholder="Todos los segmentos"
      formatLabel={capitalizeWords}
      className="w-[220px] shrink-0"
    />
  );
}
