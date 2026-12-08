"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, ChevronsUpDown, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { addContactsToInitiative } from "@/app/initiatives/actions";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface ContactOption {
  id: string;
  person_name: string | null;
  instagram: string | null;
}

// Human label for a contact; unique per contact so it can double as the
// combobox item (which filters by its own text).
function buildLabels(contacts: ContactOption[]) {
  const labels = new Map<string, string>();
  const used = new Set<string>();
  for (const c of contacts) {
    const base =
      [c.person_name, c.instagram && `@${c.instagram}`]
        .filter(Boolean)
        .join(" · ") || "Sin nombre";
    let label = base;
    let n = 2;
    while (used.has(label)) label = `${base} (${n++})`;
    used.add(label);
    labels.set(c.id, label);
  }
  return labels;
}

export function AddContactsDialog({
  initiativeId,
  availableContacts,
}: {
  initiativeId: string;
  // Contacts not yet in this initiative.
  availableContacts: ContactOption[];
}) {
  const [open, setOpen] = useState(false);
  const [comboOpen, setComboOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();

  const items = useMemo(() => {
    const labels = buildLabels(availableContacts);
    return availableContacts.map((c) => ({
      id: c.id,
      label: labels.get(c.id) ?? c.id,
    }));
  }, [availableContacts]);

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const submit = () => {
    const ids = selected;
    if (ids.length === 0) {
      toast.error("Elige al menos un contacto");
      return;
    }
    startTransition(async () => {
      try {
        await addContactsToInitiative(initiativeId, ids);
        toast.success(
          ids.length === 1 ? "Contacto añadido" : `${ids.length} contactos añadidos`,
        );
        setSelected([]);
        setOpen(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al añadir");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="size-4" />
          Añadir contactos
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Añadir contactos a la iniciativa</DialogTitle>
        </DialogHeader>
        <Popover open={comboOpen} onOpenChange={setComboOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={comboOpen}
              className="w-full justify-between"
            >
              {selected.length > 0
                ? `${selected.length} contacto${selected.length === 1 ? "" : "s"}`
                : "Buscar contactos..."}
              <ChevronsUpDown className="opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-(--radix-popover-trigger-width) p-0">
            <Command>
              <CommandInput placeholder="Buscar contactos..." className="h-9" />
              <CommandList>
                <CommandEmpty>Sin resultados.</CommandEmpty>
                <CommandGroup>
                  {items.map(({ id, label }) => (
                    <CommandItem
                      key={id}
                      value={label}
                      onSelect={() => toggle(id)}
                    >
                      {label}
                      <Check
                        className={cn(
                          "ml-auto",
                          selected.includes(id) ? "opacity-100" : "opacity-0",
                        )}
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        <DialogFooter className="items-center">
          <span className="text-muted-foreground mr-auto text-sm">
            {selected.length} seleccionado{selected.length === 1 ? "" : "s"}
          </span>
          <Button onClick={submit} disabled={isPending}>
            {isPending ? "Añadiendo..." : "Añadir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
