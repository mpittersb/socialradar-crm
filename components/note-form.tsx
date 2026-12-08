"use client";

import { useState } from "react";
import { DatePicker } from "@/components/date-picker";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { todayIso } from "@/lib/due-date";
import {
  capitalizeWords,
  NOTE_SOURCE_OPTIONS,
  type ContactPatch,
} from "@/lib/types";

// Radix Select items can't have an empty value; this one stands for "no channel".
const NONE = "__none__";

// The option matching a stored channel regardless of case (legacy notes used
// lowercase), or the stored value itself if it isn't one of the options.
const toOption = (source: string | null) =>
  source
    ? (NOTE_SOURCE_OPTIONS.find(
        (o) => o.toLowerCase() === source.toLowerCase(),
      ) ?? source)
    : null;

type NoteValues = NonNullable<ContactPatch["note"]>;

// Date + optional channel + title + body (at least one of the two). Calls onSubmit with the values and clears
// itself when it resolves true. Used to add a note to one contact or a
// selection, and (with `initial` and `onDelete`) to edit an existing one.
// With `inDialog` the buttons go in the dialog's footer, so it must be
// rendered as a direct child of DialogContent.
export function NoteForm({
  submitLabel,
  onSubmit,
  initial,
  onDelete,
  inDialog,
}: {
  submitLabel: string;
  inDialog?: boolean;
  onSubmit: (note: NoteValues) => Promise<boolean>;
  initial?: {
    occurred_at: string;
    source: string | null;
    title: string | null;
    body: string | null;
  };
  onDelete?: () => void;
}) {
  const [date, setDate] = useState(initial?.occurred_at ?? todayIso());
  const [source, setSource] = useState<string | null>(
    toOption(initial?.source ?? null),
  );
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const ok = await onSubmit({
        occurred_at: date,
        source,
        title: title.trim() || null,
        body: body.trim() || null,
      });
      if (ok) {
        setTitle("");
        setBody("");
        setSource(null);
        setDate(todayIso());
      }
    } finally {
      setSaving(false);
    }
  };

  const submitButton = (
    <Button
      onClick={handleSubmit}
      disabled={saving || !date || (!title.trim() && !body.trim())}
    >
      {saving ? "Guardando..." : submitLabel}
    </Button>
  );

  return (
    <>
      <div className="grid gap-3">
        <div className="flex gap-3">
          <div className="grid flex-1 gap-1.5">
            <Label>Fecha</Label>
            <DatePicker value={date} onChange={setDate} />
          </div>
          <div className="grid flex-1 gap-1.5">
            <Label>Canal</Label>
            <Select
              value={source ?? NONE}
              onValueChange={(next) => setSource(next === NONE ? null : next)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                <SelectItem value={NONE}>&nbsp;</SelectItem>
                {source &&
                  !(NOTE_SOURCE_OPTIONS as readonly string[]).includes(
                    source,
                  ) && <SelectItem value={source}>{source}</SelectItem>}
                {NOTE_SOURCE_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {capitalizeWords(option)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label>Título</Label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Sin título"
          />
        </div>
        <div className="grid gap-1.5">
          <Label>Cuerpo</Label>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Lo que sabemos de este contacto..."
            rows={5}
          />
        </div>
        {!inDialog && <div className="justify-self-end">{submitButton}</div>}
      </div>
      {inDialog && (
        <DialogFooter>
          {onDelete && (
            <Button
              type="button"
              variant="destructive"
              className="sm:mr-auto"
              onClick={onDelete}
            >
              Eliminar nota
            </Button>
          )}
          {submitButton}
        </DialogFooter>
      )}
    </>
  );
}
