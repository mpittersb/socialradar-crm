"use client";

import { MultiCombobox } from "@/components/multi-combobox";

export function SegmentsPicker({
  value,
  options,
  onChange,
  className,
}: {
  value: string[];
  options: string[];
  onChange: (next: string[]) => void;
  className?: string;
}) {
  return (
    <MultiCombobox
      value={value}
      options={options}
      onChange={onChange}
      
      className={className}
    />
  );
}
