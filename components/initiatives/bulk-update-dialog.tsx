"use client";

import { NoteForm } from "@/components/note-form";
import { BulkFollowUpBox } from "@/components/follow-up-box";
import { OverlayScroll } from "@/components/overlay-scroll";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ContactPatch, FollowUp } from "@/lib/types";

// Same blocks as the single-contact dialog, applied to the whole selection.
// Each block saves on its own and the dialog stays open so they can be chained.
export function BulkUpdateDialog({
  open,
  onOpenChange,
  initiativeId,
  contactIds,
  withFollowUpCount,
  onSubmit,
  onFollowUpsChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initiativeId: string;
  contactIds: string[];
  withFollowUpCount: number;
  onSubmit: (patch: ContactPatch) => Promise<boolean>;
  onFollowUpsChange: (pending: FollowUp[], contactIds: string[]) => void;
}) {
  const count = contactIds.length;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
        <OverlayScroll className="max-h-[90vh]">
          <div className="grid gap-4 p-4">
            <DialogHeader>
              <DialogTitle>
                Actualizar {count} contacto{count === 1 ? "" : "s"}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Aplica cambios a todos los contactos seleccionados
              </DialogDescription>
            </DialogHeader>
            <Card size="sm">
              <CardHeader>
                <CardTitle className="text-sm font-medium">
                  Añadir nota
                </CardTitle>
              </CardHeader>
              <CardContent>
                <NoteForm
                  submitLabel={`Añadir a ${count}`}
                  onSubmit={(note) => onSubmit({ note })}
                />
              </CardContent>
            </Card>
            <BulkFollowUpBox
              initiativeId={initiativeId}
              contactIds={contactIds}
              withFollowUpCount={withFollowUpCount}
              onChange={onFollowUpsChange}
            />
          </div>
        </OverlayScroll>
      </DialogContent>
    </Dialog>
  );
}
