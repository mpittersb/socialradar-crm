"use client";

import { useCallback, useEffect, useState } from "react";
import { XIcon } from "lucide-react";
import { toast } from "sonner";
import { deleteNote, getNotes, updateNote } from "@/app/actions";
import { updateInitiativeContacts } from "@/app/initiatives/actions";
import { SegmentsPicker } from "@/components/segments-picker";
import { NoteForm } from "@/components/note-form";
import { FollowUpSection } from "@/components/follow-up-box";
import {
  ContactSection,
  ContactSectionEmpty,
  ContactSectionBullet,
  ContactSectionRow,
} from "@/components/contact-section";
import { EditableCell } from "@/components/editable-cell";
import { NotesCell } from "@/components/notes-cell";
import { OverlayScroll } from "@/components/overlay-scroll";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  capitalizeWords,
  columnLabel,
  columnOptions,
  formatWhatsapp,
  instagramDmUrl,
  whatsappUrl,
  type ColumnDef,
  type Contact,
  type ContactPatch,
  type FollowUp,
} from "@/lib/types";
import { relativeDay } from "@/lib/due-date";

type NoteEntry = Awaited<ReturnType<typeof getNotes>>[number];

// When the dialog is opened from an initiative it shows that initiative's
// notes and follow-up, and both can be added from sub-dialogs. Without it
// (contacts table) the same sections list every initiative's (tagged with
// its name) and nothing new can be added: both always belong to one.
export interface InitiativeContext {
  id: string;
  onUpdated: (contactId: string, patch: ContactPatch) => void;
  onFollowUpsChange: (contactId: string, pending: FollowUp[]) => void;
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-muted-foreground text-xs font-normal">
        {label}
      </Label>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const FIELD_CLASS = "border border-input";

export function ContactDialog({
  contact,
  onClose,
  columns,
  onPersonNameCommit,
  onInstagramCommit,
  onWhatsappCommit,
  onTypeChange,
  onNotesCommit,
  initiative,
  onDeleteRequest,
  onFollowUpsChange,
}: {
  contact: Contact | null;
  onClose: () => void;
  columns: ColumnDef[];
  onPersonNameCommit: (id: string, next: string) => void;
  onInstagramCommit: (id: string, next: string) => void;
  onWhatsappCommit: (id: string, next: string) => void;
  onTypeChange: (id: string, next: string[]) => void;
  onNotesCommit: (id: string, next: string) => void;
  initiative?: InitiativeContext;
  onDeleteRequest: (target: { id: string; label: string }) => void;
  // Outside an initiative: the contact's pending follow-ups of every
  // initiative changed (inside one, `initiative.onFollowUpsChange` is used).
  onFollowUpsChange?: (contactId: string, pending: FollowUp[]) => void;
}) {
  const contactId = contact?.id;
  const [loaded, setLoaded] = useState<{
    id: string;
    data: NoteEntry[];
  } | null>(null);
  const notes = loaded && loaded.id === contactId ? loaded.data : [];
  const loading = !!contactId && loaded?.id !== contactId;
  // "new" opens the add form; a note opens it to view, edit or delete.
  const [noteDialog, setNoteDialog] = useState<"new" | NoteEntry | null>(null);

  const initiativeId = initiative?.id;
  const load = useCallback(
    (id: string) => {
      getNotes(id, initiativeId)
        .then((data) => setLoaded({ id, data }))
        .catch((err) => {
          setLoaded({ id, data: [] });
          toast.error(err instanceof Error ? err.message : "Error al cargar");
        });
    },
    [initiativeId],
  );

  useEffect(() => {
    if (contactId) load(contactId);
  }, [contactId, load]);

  const handleSubmit = async (patch: ContactPatch) => {
    if (!contact || !initiative) return false;
    try {
      await updateInitiativeContacts({
        initiativeId: initiative.id,
        contactIds: [contact.id],
        patch,
      });
      initiative.onUpdated(contact.id, patch);
      if (patch.note) load(contact.id);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar");
      return false;
    }
  };

  const handleEdit = async (
    id: string,
    note: NonNullable<ContactPatch["note"]>,
  ) => {
    try {
      await updateNote(id, note);
      if (contactId) load(contactId);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar");
      return false;
    }
  };

  const handleDelete = async (id: string) => {
    setLoaded((prev) =>
      prev ? { ...prev, data: prev.data.filter((i) => i.id !== id) } : prev,
    );
    try {
      await deleteNote(id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al eliminar");
      if (contactId) load(contactId);
    }
  };

  const displayName = contact
    ? contact.person_name || contact.instagram || "contacto"
    : "";

  return (
    <Dialog open={!!contact} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="flex h-[90vh] gap-0 overflow-hidden p-0 sm:max-w-[min(1200px,95vw)]"
        aria-describedby={undefined}
        showCloseButton={false}
      >
        {contact && (
          <>
            <OverlayScroll className="w-[340px] shrink-0 border-r">
              <aside className="flex min-h-full flex-col gap-4 p-4">
                <DialogTitle className="truncate pr-2 text-base font-semibold">
                  {displayName}
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Datos, notas y seguimiento del contacto
                </DialogDescription>

                <div className="flex flex-col gap-3">
                  <Field label={columnLabel(columns, "person_name", "Nombre")}>
                    <EditableCell
                      key={contact.id}
                      value={contact.person_name ?? ""}
                      onCommit={(v) => onPersonNameCommit(contact.id, v)}
                      placeholder=""
                      className={FIELD_CLASS}
                    />
                  </Field>
                  <Field label={columnLabel(columns, "instagram", "Instagram")}>
                    <EditableCell
                      key={contact.id}
                      value={contact.instagram ?? ""}
                      onCommit={(v) => onInstagramCommit(contact.id, v)}
                      placeholder="usuario"
                      className={FIELD_CLASS}
                      href={
                        contact.instagram
                          ? instagramDmUrl(contact.instagram)
                          : undefined
                      }
                    />
                  </Field>
                  <Field label={columnLabel(columns, "whatsapp", "Whatsapp")}>
                    <EditableCell
                      key={contact.id}
                      value={contact.whatsapp ?? ""}
                      onCommit={(v) => onWhatsappCommit(contact.id, v)}
                      placeholder=""
                      className={FIELD_CLASS}
                      href={
                        contact.whatsapp
                          ? whatsappUrl(contact.whatsapp)
                          : undefined
                      }
                      displayValue={
                        contact.whatsapp
                          ? formatWhatsapp(contact.whatsapp)
                          : undefined
                      }
                    />
                  </Field>
                  <Field label={columnLabel(columns, "segments", "Segmentos")}>
                    <SegmentsPicker
                      value={contact.segments}
                      options={columnOptions(columns, "segments")}
                      onChange={(next) => onTypeChange(contact.id, next)}
                      className={FIELD_CLASS}
                    />
                  </Field>
                  <Field label={columnLabel(columns, "notes", "Notas")}>
                    <NotesCell
                      key={contact.id}
                      value={contact.notes}
                      onCommit={(v) => onNotesCommit(contact.id, v)}
                      className={FIELD_CLASS}
                    />
                  </Field>
                </div>

                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="mt-auto w-fit px-0 text-destructive"
                  onClick={() => {
                    onDeleteRequest({ id: contact.id, label: displayName });
                    onClose();
                  }}
                >
                  Eliminar contacto
                </Button>
              </aside>
            </OverlayScroll>

            <div className="flex min-w-0 flex-1 flex-col">
              {/* Same padding and line height as the contact's name in the
                  sidebar so both titles and the close button share a line. */}
              <div className="flex h-6 shrink-0 items-center justify-between gap-2 px-4 mt-4">
                <span className="truncate text-base font-semibold">
                  Actividad
                </span>
                <DialogClose asChild>
                  <Button type="button" variant="ghost" size="icon-sm">
                    <XIcon />
                    <span className="sr-only">Cerrar</span>
                  </Button>
                </DialogClose>
              </div>
              <OverlayScroll className="min-h-0 flex-1">
                <div className="flex flex-col gap-8 p-4">
                  <ContactSection
                    title="Notas"
                    count={loading ? undefined : notes.length}
                    addLabel="Añadir nota"
                    onAdd={initiative ? () => setNoteDialog("new") : undefined}
                  >
                    {loading && (
                      <ContactSectionEmpty>Cargando...</ContactSectionEmpty>
                    )}
                    {!loading && notes.length === 0 && (
                      <ContactSectionEmpty>Sin notas</ContactSectionEmpty>
                    )}
                    {!loading &&
                      notes.map((note) => (
                        <ContactSectionRow
                          key={note.id}
                          onClick={() => setNoteDialog(note)}
                        >
                          <ContactSectionBullet />
                          <span className="max-w-1/2 shrink-0 truncate font-medium">
                            {note.title || "Nota sin título"}
                          </span>
                          <span className="text-muted-foreground min-w-0 max-w-sm truncate">
                            {note.body || "Esta nota no tiene contenido"}
                          </span>
                          <span aria-hidden className="flex-1" />
                          {!initiative && (
                            <Badge variant="outline">
                              {note.initiatives.name}
                            </Badge>
                          )}
                          {note.source && (
                            <span className="text-muted-foreground shrink-0 text-xs">
                              {capitalizeWords(note.source)}
                            </span>
                          )}
                          <span
                            className="text-muted-foreground shrink-0 text-xs"
                            title={note.occurred_at
                              .split("-")
                              .reverse()
                              .join("/")}
                          >
                            {relativeDay(note.occurred_at)}
                          </span>
                        </ContactSectionRow>
                      ))}
                  </ContactSection>

                  <FollowUpSection
                    key={contact.id}
                    contactId={contact.id}
                    initiativeId={initiative?.id}
                    onPendingChange={(pending) =>
                      (initiative?.onFollowUpsChange ?? onFollowUpsChange)?.(
                        contact.id,
                        pending,
                      )
                    }
                  />
                </div>
              </OverlayScroll>
            </div>

            <Dialog
              open={!!noteDialog}
              onOpenChange={(next) => !next && setNoteDialog(null)}
            >
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>
                    {noteDialog === "new" ? "Nueva nota" : "Nota"}
                  </DialogTitle>
                  <DialogDescription className="sr-only">
                    Información sobre {displayName}
                  </DialogDescription>
                </DialogHeader>
                {noteDialog === "new" && (
                  <NoteForm
                    inDialog
                    submitLabel="Añadir nota"
                    onSubmit={async (note) => {
                      const ok = await handleSubmit({ note });
                      if (ok) setNoteDialog(null);
                      return ok;
                    }}
                  />
                )}
                {noteDialog && noteDialog !== "new" && (
                  <NoteForm
                    inDialog
                    key={noteDialog.id}
                    initial={noteDialog}
                    submitLabel="Guardar"
                    onSubmit={async (note) => {
                      const ok = await handleEdit(noteDialog.id, note);
                      if (ok) setNoteDialog(null);
                      return ok;
                    }}
                    onDelete={() => {
                      handleDelete(noteDialog.id);
                      setNoteDialog(null);
                    }}
                  />
                )}
              </DialogContent>
            </Dialog>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
