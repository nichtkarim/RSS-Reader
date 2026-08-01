"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiKeySchema, type ApiKeyInput } from "@/lib/validators";
import { api } from "@/lib/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/states/empty-state";
import { KeyRound, Copy } from "lucide-react";
import { toast } from "sonner";

const ALL_SCOPES = ["feeds:read", "feeds:write", "items:read", "items:write", "import", "export"];

export default function ApiKeysPage() {
  const qc = useQueryClient();
  const { data: keys } = useQuery({ queryKey: ["api-keys"], queryFn: api.apiKeys.list });
  const [newKey, setNewKey] = useState<string | null>(null);
  const [scopes, setScopes] = useState<string[]>(["feeds:read", "items:read"]);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ApiKeyInput>({
    resolver: zodResolver(apiKeySchema),
    defaultValues: { scopes: ["feeds:read", "items:read"] },
  });

  async function onSubmit(values: ApiKeyInput) {
    try {
      const created = await api.apiKeys.create({ ...values, scopes });
      setNewKey(created.key);
      toast.success("API-Schlüssel erstellt. Nur einmal sichtbar!");
      reset();
      qc.invalidateQueries({ queryKey: ["api-keys"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Fehler beim Erstellen.");
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 overflow-y-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>API-Schlüssel</CardTitle>
          <CardDescription>Schlüssel werden gehasht gespeichert und nur einmal vollständig angezeigt.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="name" className="text-sm font-medium">Name</label>
              <Input id="name" placeholder="Meine App" {...register("name")} aria-invalid={!!errors.name} />
              {errors.name && <p className="text-xs text-destructive" role="alert">{errors.name.message}</p>}
            </div>
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">Scopes</legend>
              <div className="flex flex-wrap gap-2">
                {ALL_SCOPES.map((s) => (
                  <label key={s} className="flex items-center gap-1.5 text-sm">
                    <input
                      type="checkbox"
                      checked={scopes.includes(s)}
                      onChange={(e) =>
                        setScopes(e.target.checked ? [...scopes, s] : scopes.filter((x) => x !== s))
                      }
                      className="h-4 w-4 rounded border-input"
                    />
                    <code className="text-xs">{s}</code>
                  </label>
                ))}
              </div>
            </fieldset>
            <Button type="submit" disabled={isSubmitting}>Schlüssel erstellen</Button>
          </form>

          {newKey && (
            <div className="mt-4 flex items-center gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3" role="alert">
              <code className="flex-1 truncate text-xs">{newKey}</code>
              <Button
                variant="outline" size="sm"
                onClick={() => { navigator.clipboard.writeText(newKey); toast.success("Kopiert."); }}
              >
                <Copy /> Kopieren
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {keys?.length === 0 && (
        <EmptyState icon={KeyRound} title="Keine API-Schlüssel" description="Erstelle einen Schlüssel für den programmatischen Zugriff auf die API." />
      )}

      <ul className="space-y-2">
        {keys?.map((k) => (
          <li key={k.id} className="flex items-center gap-3 rounded-md border bg-card p-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{k.name}</p>
              <p className="text-xs text-muted-foreground">{k.scopes.join(", ")}</p>
            </div>
            {k.revoked_at ? <Badge variant="destructive">Widerrufen</Badge> : <Badge>Aktiv</Badge>}
            {!k.revoked_at && (
              <Button
                variant="ghost" size="sm"
                onClick={async () => { await api.apiKeys.revoke(k.id); qc.invalidateQueries({ queryKey: ["api-keys"] }); }}
              >
                Widerrufen
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
