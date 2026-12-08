"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function EditableCell({
  value,
  onCommit,
  placeholder,
  className,
  href,
  displayValue,
  onLinkClick,
}: {
  value: string;
  onCommit: (next: string) => void;
  placeholder?: string;
  className?: string;
  // When set (and value is non-empty), the cell renders as a link: a single
  // click opens it, a double click switches to editing instead.
  href?: string;
  displayValue?: string;
  onLinkClick?: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const [editing, setEditing] = useState(false);

  const commit = () => {
    setEditing(false);
    if (draft !== value) onCommit(draft);
  };

  const startEditing = () => {
    setDraft(value);
    setEditing(true);
  };

  if (!editing) {
    if (href && value) {
      return (
        <div className="flex w-full min-w-0 items-center gap-0.5">
          <Button
            asChild
            type="button"
            variant="ghost"
            className={cn(
              "h-8 min-w-0 flex-1 justify-start truncate px-2 font-normal",
              className
            )}
          >
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              title="Clic: abrir · doble clic: editar"
              onClick={() => onLinkClick?.()}
              onDoubleClick={(e) => {
                e.preventDefault();
                startEditing();
              }}
            >
              <span className="truncate">{displayValue ?? value}</span>
            </a>
          </Button>
        </div>
      );
    }

    return (
      <Button
        type="button"
        variant="ghost"
        className={cn(
          "h-8 w-full min-w-0 justify-start px-2 font-normal",
          !value && "text-muted-foreground",
          className
        )}
        onClick={startEditing}
      >
        <span className="truncate">
          {value ? (displayValue ?? value) : placeholder ?? ""}
        </span>
      </Button>
    );
  }

  return (
    <Input
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setDraft(value);
          setEditing(false);
        }
      }}
      className={cn("h-8", className)}
    />
  );
}
