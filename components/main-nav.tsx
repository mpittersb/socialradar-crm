"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronDown, Plus } from "lucide-react";
import { toast } from "sonner";
import { updateInitiative } from "@/app/initiatives/actions";
import { AddInitiativeDialog } from "@/components/initiatives/add-initiative-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const tabClass = (active: boolean) =>
  cn(
    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
    active
      ? "bg-muted text-foreground"
      : "text-muted-foreground hover:text-foreground",
  );

export function MainNav({
  initiatives,
}: {
  initiatives: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
  }[];
}) {
  const pathname = usePathname();
  const [createOpen, setCreateOpen] = useState(false);
  const current = initiatives.find(
    (i) => pathname === `/iniciativa/${i.slug}`,
  );

  return (
    <nav className="flex h-12 shrink-0 items-center gap-1 border-b px-4">
      <Link href="/" className={tabClass(pathname === "/")}>
        Contactos
      </Link>

      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            tabClass(pathname.startsWith("/iniciativa")),
            "flex items-center gap-1 outline-none",
          )}
        >
          Iniciativas
          <ChevronDown className="size-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-56">
          {initiatives.map((i) => {
            const href = `/iniciativa/${i.slug}`;
            return (
              <DropdownMenuItem key={i.id} asChild>
                <Link href={href}>
                  <span className="flex-1 truncate">{i.name}</span>
                  {pathname === href && <Check className="size-4" />}
                </Link>
              </DropdownMenuItem>
            );
          })}
          {initiatives.length > 0 && <DropdownMenuSeparator />}
          <DropdownMenuItem onSelect={() => setCreateOpen(true)}>
            <Plus className="size-4" />
            Crear nueva iniciativa
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {current && (
        <>
          <Separator
            orientation="vertical"
            className="mx-2 data-vertical:h-4 data-vertical:self-center"
          />
          {/* Keyed so the optimistic name resets when switching initiatives. */}
          <InitiativeTitle key={current.id} initiative={current} />
        </>
      )}

      {/* Outside the menu so it survives the menu closing on select. */}
      <AddInitiativeDialog open={createOpen} onOpenChange={setCreateOpen} />
    </nav>
  );
}

// Current initiative's name; clicking it edits it in place, Enter/blur
// commits. The button always renders (invisible while editing) so it keeps
// sizing the slot and the input sits on top of it.
function InitiativeTitle({
  initiative,
}: {
  initiative: { id: string; name: string; description: string | null };
}) {
  const [title, setTitle] = useState(initiative.name);
  const [draft, setDraft] = useState(title);
  const [editing, setEditing] = useState(false);
  const [, startTransition] = useTransition();

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (!next || next === title) return;
    const prev = title;
    setTitle(next);
    startTransition(async () => {
      try {
        await updateInitiative(initiative.id, { name: next });
      } catch (err) {
        setTitle(prev);
        toast.error(err instanceof Error ? err.message : "Error al guardar");
      }
    });
  };

  return (
    <h1
      className="relative flex h-8 max-w-64 min-w-0 shrink items-center"
      title={editing ? undefined : initiative.description || title}
    >
      <Button
        type="button"
        variant="ghost"
        className={cn(
          "max-w-full min-w-16 shrink justify-start px-3 text-sm font-semibold",
          editing && "invisible",
        )}
        onClick={() => {
          setDraft(title);
          setEditing(true);
        }}
      >
        <span className="truncate">{editing ? draft : title}</span>
      </Button>
      {editing && (
        <Input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              setDraft(title);
              setEditing(false);
            }
          }}
          className="absolute inset-0 px-3 text-sm font-semibold md:text-sm"
        />
      )}
    </h1>
  );
}
