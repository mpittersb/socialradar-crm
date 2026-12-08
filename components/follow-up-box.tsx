"use client";

import { useEffect, useState } from "react";
import { addDays, format } from "date-fns";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  addFollowUp,
  completePendingFollowUps,
  deleteFollowUp,
  getContactInitiatives,
  getFollowUps,
  setFollowUpDone,
} from "@/app/initiatives/actions";
import {
  ContactSection,
  ContactSectionEmpty,
  ContactSectionRow,
} from "@/components/contact-section";
import { DatePicker } from "@/components/date-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { dueDateColorClass, relativeDay } from "@/lib/due-date";
import type { FollowUp } from "@/lib/types";
import { cn } from "@/lib/utils";

const QUICK_DAY_OFFSETS = [1, 2, 3, 5, 7];

const formatDue = (iso: string) =>
  format(new Date(`${iso}T00:00:00`), "dd/MM/yyyy");

const errorToast = (err: unknown) =>
  toast.error(err instanceof Error ? err.message : "Error al guardar");

// Text + due date. Calls onSubmit with the values and
// clears itself when it resolves true.
// With `inDialog` the button goes in the dialog's footer, so it must be
// rendered as a direct child of DialogContent.
function FollowUpForm({
  submitLabel,
  onSubmit,
  inDialog,
}: {
  submitLabel: string;
  inDialog?: boolean;
  onSubmit: (values: { text: string; dueDate: string }) => Promise<boolean>;
}) {
  const [text, setText] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      const ok = await onSubmit({
        text: text.trim(),
        dueDate,
      });
      if (ok) {
        setText("");
        setDueDate("");
      }
    } finally {
      setSaving(false);
    }
  };

  const submitButton = (
    <Button onClick={submit} disabled={saving || !text.trim() || !dueDate}>
      {saving ? "Guardando..." : submitLabel}
    </Button>
  );

  return (
    <>
      <div className="grid gap-3">
        <div className="flex gap-1">
          {QUICK_DAY_OFFSETS.map((days) => {
            const iso = format(addDays(new Date(), days), "yyyy-MM-dd");
            return (
              <Button
                key={days}
                type="button"
                variant={dueDate === iso ? "default" : "outline"}
                onClick={() => setDueDate(iso)}
              >
                +{days}
              </Button>
            );
          })}
          <div className="min-w-0 flex-1">
            <DatePicker value={dueDate} onChange={setDueDate} />
          </div>
        </div>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Qué hay que hacer..."
          rows={3}
        />
        {!inDialog && <div className="justify-self-end">{submitButton}</div>}
      </div>
      {inDialog && <DialogFooter>{submitButton}</DialogFooter>}
    </>
  );
}

type PendingItem = FollowUp & { initiativeName?: string };

// Pending follow-ups of a contact: in one initiative (with initiativeId), or
// across all of them with the initiative's name (contacts table).
async function loadPending(
  contactId: string,
  initiativeId?: string,
): Promise<PendingItem[]> {
  if (initiativeId) {
    const all = await getFollowUps(contactId, initiativeId);
    return all.filter((f) => !f.completed_at);
  }
  const entries = await getContactInitiatives(contactId);
  return entries
    .flatMap((e) => e.follow_ups.map((f) => ({ ...f, initiativeName: e.name })))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
}

// The pending follow-up of a contact (usually just one). Inside an initiative
// "+" shows only when there is none; from the contacts table it lists every
// initiative's and can't add (a follow-up always belongs to an initiative).
// Completed ones are kept in the database but not listed; completing offers
// an undo instead. `onPendingChange` reports the fresh pending list of the
// initiative so its table can update the row.
export function FollowUpSection({
  contactId,
  initiativeId,
  onPendingChange,
}: {
  contactId: string;
  initiativeId?: string;
  onPendingChange?: (pending: FollowUp[]) => void;
}) {
  const [pending, setPending] = useState<PendingItem[] | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadPending(contactId, initiativeId)
      .then((data) => !cancelled && setPending(data))
      .catch((err) => {
        if (cancelled) return;
        setPending([]);
        errorToast(err);
      });
    return () => {
      cancelled = true;
    };
  }, [contactId, initiativeId]);

  // Refetches after each write.
  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      const next = await loadPending(contactId, initiativeId);
      setPending(next);
      onPendingChange?.(next);
      return true;
    } catch (err) {
      errorToast(err);
      return false;
    }
  };

  const complete = async (f: FollowUp) => {
    const ok = await run(() =>
      setFollowUpDone(f.id, f.initiative_id, contactId, true),
    );
    if (!ok) return;
    toast.success("Seguimiento completado", {
      action: {
        label: "Deshacer",
        onClick: () =>
          run(() => setFollowUpDone(f.id, f.initiative_id, contactId, false)),
      },
    });
  };

  return (
    <>
      <ContactSection
        title="Seguimiento"
        addLabel="Añadir seguimiento"
        onAdd={
          initiativeId && pending?.length === 0
            ? () => setAdding(true)
            : undefined
        }
      >
        {!pending && <ContactSectionEmpty>Cargando...</ContactSectionEmpty>}
        {pending?.length === 0 && (
          <ContactSectionEmpty>Sin seguimiento pendiente</ContactSectionEmpty>
        )}
        {pending?.map((f) => (
          <ContactSectionRow key={f.id}>
            <Checkbox
              aria-label="Marcar como hecho"
              checked={false}
              onCheckedChange={() => complete(f)}
            />
            <span className="min-w-0 flex-1 truncate">{f.text}</span>
            {f.initiativeName && (
              <Badge variant="outline">{f.initiativeName}</Badge>
            )}
            <span
              className={cn(
                "text-muted-foreground shrink-0 text-xs",
                dueDateColorClass(f.due_date),
              )}
              title={formatDue(f.due_date)}
            >
              {relativeDay(f.due_date)}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="text-muted-foreground"
              aria-label="Eliminar seguimiento"
              onClick={() =>
                run(() => deleteFollowUp(f.id, f.initiative_id, contactId))
              }
            >
              <Trash2 className="size-3.5" />
            </Button>
          </ContactSectionRow>
        ))}
      </ContactSection>

      {initiativeId && (
        <Dialog open={adding} onOpenChange={setAdding}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Nuevo seguimiento</DialogTitle>
              <DialogDescription className="sr-only">
                Próximo paso con este contacto
              </DialogDescription>
            </DialogHeader>
            <FollowUpForm
              inDialog
              submitLabel="Añadir seguimiento"
              onSubmit={async ({ text, dueDate }) => {
                const ok = await run(() =>
                  addFollowUp({
                    initiativeId,
                    contactIds: [contactId],
                    text,
                    dueDate,
                  }),
                );
                if (ok) setAdding(false);
                return ok;
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

// Bulk version: adds the same follow-up to every selected contact, or
// completes all their pending ones. `onChange` runs after each write so the
// table can refetch what it shows.
export function BulkFollowUpBox({
  initiativeId,
  contactIds,
  withFollowUpCount,
  onChange,
}: {
  initiativeId: string;
  contactIds: string[];
  withFollowUpCount: number;
  onChange: (pending: FollowUp[], contactIds: string[]) => void;
}) {
  const count = contactIds.length;
  const [completing, setCompleting] = useState(false);

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm font-medium">Seguimiento</CardTitle>
      </CardHeader>
      <CardContent>
        <FollowUpForm
          submitLabel={`Añadir a ${count}`}
          onSubmit={async ({ text, dueDate }) => {
            try {
              const pending = await addFollowUp({
                initiativeId,
                contactIds,
                text,
                dueDate,
              });
              onChange(pending, contactIds);
              return true;
            } catch (err) {
              errorToast(err);
              return false;
            }
          }}
        />
      </CardContent>
      <CardFooter className="justify-between border-t-0 bg-transparent pt-0">
        <span className="text-muted-foreground text-xs">
          {withFollowUpCount} de {count} con seguimiento pendiente
        </span>
        {withFollowUpCount > 0 && (
          <Button
            type="button"
            variant="ghost"
            disabled={completing}
            onClick={async () => {
              setCompleting(true);
              try {
                const pending = await completePendingFollowUps(
                  initiativeId,
                  contactIds,
                );
                onChange(pending, contactIds);
              } catch (err) {
                errorToast(err);
              } finally {
                setCompleting(false);
              }
            }}
          >
            Completar pendientes ({withFollowUpCount})
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
