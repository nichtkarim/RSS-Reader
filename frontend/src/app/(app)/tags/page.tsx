"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { tagSchema, type TagInput } from "@/lib/validators";
import { useTags } from "@/lib/hooks/queries";
import { api } from "@/lib/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

export default function TagsPage() {
  const { data: tags } = useTags();
  const qc = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<TagInput>({
    resolver: zodResolver(tagSchema),
  });

  async function onSubmit(values: TagInput) {
    await api.tags.create(values);
    toast.success("Tag erstellt.");
    reset();
    qc.invalidateQueries({ queryKey: ["tags"] });
  }

  async function onDelete(id: string) {
    await api.tags.remove(id);
    toast.success("Tag gelöscht.");
    qc.invalidateQueries({ queryKey: ["tags"] });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 overflow-y-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Tagverwaltung</CardTitle>
          <CardDescription>Markiere Artikel mit eigenen Tags.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="flex gap-2" noValidate>
            <div className="flex-1">
              <label htmlFor="name" className="sr-only">Tagname</label>
              <Input id="name" placeholder="Neuer Tag…" {...register("name")} aria-invalid={!!errors.name} />
              {errors.name && <p className="mt-1 text-xs text-destructive" role="alert">{errors.name.message}</p>}
            </div>
            <Button type="submit" disabled={isSubmitting}>Erstellen</Button>
          </form>
        </CardContent>
      </Card>
      <div className="flex flex-wrap gap-2">
        {tags?.map((t) => (
          <span key={t.id} id={t.id} className="inline-flex items-center gap-1">
            <Badge variant="outline" style={{ borderColor: t.color ?? undefined }}>{t.name}</Badge>
            <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Tag ${t.name} löschen`} onClick={() => onDelete(t.id)}>
              <Trash2 />
            </Button>
          </span>
        ))}
      </div>
    </div>
  );
}
