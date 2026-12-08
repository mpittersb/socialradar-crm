"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createInitiative } from "@/app/initiatives/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function AddInitiativeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPending, startTransition] = useTransition();

  const submit = () => {
    if (!name.trim()) {
      toast.error("El nombre es obligatorio");
      return;
    }
    startTransition(async () => {
      try {
        const created = await createInitiative({
          name,
          description: description || null,
        });
        toast.success("Iniciativa creada");
        setName("");
        setDescription("");
        onOpenChange(false);
        router.push(`/iniciativa/${created.slug}`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al crear");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nueva iniciativa</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor="initiative_name">Nombre</Label>
            <Input
              id="initiative_name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Research de mercado"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="initiative_description">Descripción</Label>
            <Textarea
              id="initiative_description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="De qué trata esta iniciativa..."
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={isPending}>
            {isPending ? "Creando..." : "Crear"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
