"use client";

import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";

// Multi-select built on the shadcn Combobox (chips variant). The trigger grows
// vertically when the selected chips need more room.
export function MultiCombobox({
  value,
  options,
  onChange,
  placeholder,
  formatLabel = (option) => option,
  className,
}: {
  value: string[];
  options: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  formatLabel?: (option: string) => string;
  className?: string;
}) {
  const anchor = useComboboxAnchor();

  return (
    <Combobox
      multiple
      autoHighlight
      items={options}
      value={value}
      onValueChange={(next: string[]) =>
        // Keep the canonical option order regardless of click order.
        onChange(options.filter((o) => next.includes(o)))
      }
    >
      <ComboboxChips ref={anchor} className={className}>
        <ComboboxValue>
          {(values: string[]) => (
            <>
              {values.map((v) => (
                <ComboboxChip key={v}>{formatLabel(v)}</ComboboxChip>
              ))}
              <ComboboxChipsInput
                placeholder={values.length === 0 ? placeholder : undefined}
              />
            </>
          )}
        </ComboboxValue>
      </ComboboxChips>
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>Sin resultados.</ComboboxEmpty>
        <ComboboxList>
          {(item: string) => (
            <ComboboxItem key={item} value={item}>
              {formatLabel(item)}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
