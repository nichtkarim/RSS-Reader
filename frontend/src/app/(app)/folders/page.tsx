"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { folderSchema, type FolderInput } from "@/lib/validators";
import { useFolders } from "@/lib/hooks/queries";
import { api } from "@/lib/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Folder, Trash2 } from "lucide-react";
import { toast } from "sonner";

export default function FoldersPage() {
  const { data: folders } = useFolders();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FolderInput>({
    resolver: zodResolver(folderSchema),
  });

  async function onSubmit(values: FolderInput) {
    setBusy(true);
    try {
      await api.folders.create(values);
      toast.success("Ordner erstellt.");
      reset();
      qc.invalidateQueries({ queryKey: ["folders"] });
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(id: string) {
    await api.folders.remove(id);
    toast.success("Ordner gelöscht.");
    qc.invalidateQueries({ queryKey: ["folders"] });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 overflow-y-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Ordnerverwaltung</CardTitle>
          <CardDescription>Organisiere deine Feeds in Ordnern.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="flex gap-2" noValidate>
            <div className="flex-1">
              <label htmlFor="name" className="sr-only">Ordnername</label>
              <Input id="name" placeholder="Neuer Ordner…" {...register("name")} aria-invalid={!!errors.name} />
              {errors.name && <p className="mt-1 text-xs text-destructive" role="alert">{errors.name.message}</p>}
            </div>
            <Button type="submit" disabled={busy}>Erstellen</Button>
          </form>
        </CardContent>
      </Card>
      <ul className="space-y-2">
        {folders?.map((f) => (
          <li key={f.id} className="flex items-center gap-3 rounded-md border bg-card p-3">
            <Folder className="h-4 w-4" style={{ color: f.color ?? undefined }} aria-hidden />
            <span className="flex-1 text-sm font-medium">{f.name}</span>
            <Button variant="ghost" size="icon" aria-label={`Ordner ${f.name} löschen`} onClick={() => onDelete(f.id)}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
