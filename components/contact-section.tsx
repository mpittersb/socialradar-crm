"use client";

import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// One block of the contact dialog: a title with an optional count and "+"
// button, and its rows inside a single card (no separators between rows).
export function ContactSection({
  title,
  count,
  addLabel,
  onAdd,
  children,
}: {
  title: string;
  count?: number;
  addLabel?: string;
  onAdd?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex h-7 items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          {title}
          {count !== undefined && <Badge variant="secondary">{count}</Badge>}
        </span>
        {onAdd && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={addLabel}
            onClick={onAdd}
          >
            <Plus />
          </Button>
        )}
      </div>
      <div className="flex flex-col rounded-lg border p-1">{children}</div>
    </section>
  );
}

export function ContactSectionEmpty({ children }: { children: string }) {
  return (
    <p className="text-muted-foreground px-2 py-1.5 text-sm">{children}</p>
  );
}

// Timeline dot: a short vertical line joins it to the dots of the rows
// above and below (hidden on the first and last row).
export function ContactSectionBullet() {
  return (
    <span
      aria-hidden
      className="relative -mr-1 flex w-2.5 shrink-0 items-center justify-center self-stretch"
    >
      <span className="bg-border absolute -top-1.5 bottom-[calc(50%+6px)] w-px group-first/row:hidden" />
      <span className="bg-muted-foreground/60 size-1.5 rounded-full" />
      <span className="bg-border absolute top-[calc(50%+6px)] -bottom-1.5 w-px group-last/row:hidden" />
    </span>
  );
}

// One single-line row. With onClick the whole row is a button that opens it.
export function ContactSectionRow({
  onClick,
  children,
}: {
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const className =
    "group/row flex min-h-9 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm";
  return onClick ? (
    <button
      type="button"
      className={cn(
        className,
        "hover:bg-muted focus-visible:bg-muted outline-none",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  ) : (
    <div className={className}>{children}</div>
  );
}
