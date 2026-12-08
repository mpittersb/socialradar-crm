"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { SegmentsPicker } from "@/components/segments-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { columnOptions, instagramUrl, type ColumnDef } from "@/lib/types";

export function AddAccountDialog({
  columns,
  onCreate,
}: {
  columns: ColumnDef[];
  onCreate: (input: {
    instagram: string | null;
    segments: string[];
    person_name: string | null;
    whatsapp: string | null;
    notes: string | null;
  }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [handle, setHandle] = useState("");
  const [type, setType] = useState<string[]>([]);
  const [personName, setPersonName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [notes, setNotes] = useState("");
  const [isPending, startTransition] = useTransition();

  const reset = () => {
    setHandle("");
    setType([]);
    setPersonName("");
    setWhatsapp("");
    setNotes("");
  };

  const submit = () => {
    if (!personName.trim()) {
      toast.error("El nombre es obligatorio");
      return;
    }
    startTransition(async () => {
      try {
        await onCreate({
          instagram: handle.trim() || null,
          segments: type,
          person_name: personName.trim(),
          whatsapp: whatsapp.trim() || null,
          notes: notes.trim() || null,
        });
        toast.success("Contacto añadido");
        reset();
        setOpen(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al crear");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          Añadir contacto
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Añadir contacto</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor="person_name">Nombre</Label>
            <Input
              id="person_name"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="Nombre de la persona"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="instagram">Instagram</Label>
            <Input
              id="instagram"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="mi_cuenta"
            />
            {handle.trim() && (
              <p className="text-muted-foreground text-xs">
                {instagramUrl(handle.trim())}
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="whatsapp">Whatsapp</Label>
            <Input
              id="whatsapp"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="+34 600 000 000"
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Segmentos</Label>
            <SegmentsPicker
              value={type}
              options={columnOptions(columns, "segments")}
              onChange={setType}
              className="w-full"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="notes">Contexto</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contexto..."
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={isPending}>
            {isPending ? "Guardando..." : "Guardar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
