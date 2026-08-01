"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { webhookSchema, type WebhookInput } from "@/lib/validators";
import { api } from "@/lib/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/states/empty-state";
import { Webhook, Trash2, Copy } from "lucide-react";
import { toast } from "sonner";

export default function WebhooksPage() {
  const qc = useQueryClient();
  const { data: hooks } = useQuery({ queryKey: ["webhooks"], queryFn: api.webhooks.list });
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<WebhookInput>({
    resolver: zodResolver(webhookSchema),
    defaultValues: { active: true },
  });

  async function onSubmit(values: WebhookInput) {
    try {
      const created = await api.webhooks.create(values);
      setNewSecret(created.secret);
      toast.success("Webhook erstellt. Secret nur einmal sichtbar – jetzt kopieren!");
      reset();
      qc.invalidateQueries({ queryKey: ["webhooks"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Fehler beim Erstellen.");
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 overflow-y-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Webhook-Verwaltung</CardTitle>
          <CardDescription>
            Ausgehende Webhooks mit HMAC-SHA256-Signatur, Replay-Schutz und Retry mit Backoff.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="event_type" className="text-sm font-medium">Ereignistyp</label>
              <Input id="event_type" placeholder="item.created" {...register("event_type")} aria-invalid={!!errors.event_type} />
              {errors.event_type && <p className="text-xs text-destructive" role="alert">{errors.event_type.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="callback_url" className="text-sm font-medium">Callback-URL (HTTPS)</label>
              <Input id="callback_url" type="url" placeholder="https://example.com/hook" {...register("callback_url")} aria-invalid={!!errors.callback_url} />
              {errors.callback_url && <p className="text-xs text-destructive" role="alert">{errors.callback_url.message}</p>}
            </div>
            <Button type="submit" disabled={isSubmitting}>Webhook erstellen</Button>
          </form>

          {newSecret && (
            <div className="mt-4 flex items-center gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3" role="alert">
              <code className="flex-1 truncate text-xs">{newSecret}</code>
              <Button
                variant="outline" size="sm"
                onClick={() => { navigator.clipboard.writeText(newSecret); toast.success("Kopiert."); }}
              >
                <Copy /> Kopieren
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {hooks?.length === 0 && (
        <EmptyState icon={Webhook} title="Keine Webhooks" description="Erstelle deinen ersten Webhook, um Ereignisse zu empfangen." />
      )}

      <ul className="space-y-2">
        {hooks?.map((h) => (
          <li key={h.id} className="flex items-center gap-3 rounded-md border bg-card p-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{h.callback_url}</p>
              <p className="text-xs text-muted-foreground">{h.event_type}</p>
            </div>
            <Badge variant={h.active ? "default" : "secondary"}>{h.active ? "Aktiv" : "Inaktiv"}</Badge>
            <Button
              variant="ghost" size="icon" aria-label="Webhook löschen"
              onClick={async () => { await api.webhooks.remove(h.id); qc.invalidateQueries({ queryKey: ["webhooks"] }); }}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
