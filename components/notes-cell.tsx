"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export function NotesCell({
  value,
  onCommit,
  className,
}: {
  value: string | null;
  onCommit: (next: string) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState(value ?? "");
  const [open, setOpen] = useState(false);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (!next && draft !== (value ?? "")) onCommit(draft);
        if (next) setDraft(value ?? "");
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className={cn(
            "h-8 w-full min-w-0 justify-start px-2 font-normal",
            !value && "text-muted-foreground",
            className
          )}
        >
          <span className="truncate">{value}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="start">
        <Textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Contexto..."
          className="min-h-24"
        />
      </PopoverContent>
    </Popover>
  );
}
