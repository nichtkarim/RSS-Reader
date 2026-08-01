"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KeyRound, Copy, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const [accessKey, setAccessKey] = useState("");
  const [newKey, setNewKey] = useState<{ access_key: string; notice: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!accessKey.trim()) return;
    setBusy(true);
    try {
      await api.auth.login(accessKey.trim());
      router.push("/articles");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Anmeldung fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function onCreateKey() {
    setBusy(true);
    try {
      const r = await api.auth.register();
      setNewKey(r);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Fehler beim Erstellen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <KeyRound className="h-8 w-8 text-primary" aria-hidden />
          <CardTitle className="text-xl">RSS Reader</CardTitle>
          <CardDescription>
            Kontenlos & privat: Keine E-Mail, kein Passwort.
            Dein kryptographischer Zugangsschlüssel ist deine Identität.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {!newKey ? (
            <>
              <form onSubmit={onLogin} className="space-y-3" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="access_key" className="text-sm font-medium">Zugangsschlüssel</label>
                  <Input
                    id="access_key"
                    type="password"
                    autoComplete="off"
                    placeholder="rrk_…"
                    value={accessKey}
                    onChange={(e) => setAccessKey(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={busy || !accessKey.trim()}>
                  {busy ? "Anmelden…" : "Mit Schlüssel anmelden"}
                </Button>
              </form>

              <div className="relative">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">oder</span>
                </div>
              </div>

              <Button variant="outline" className="w-full" onClick={onCreateKey} disabled={busy}>
                Neuen Zugangsschlüssel erstellen
              </Button>
            </>
          ) : (
            <div className="space-y-4" role="alert">
              <div className="flex items-start gap-2 rounded-md border border-green-500/40 bg-green-500/10 p-3 text-sm">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden />
                <p>{newKey.notice}</p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="new_key" className="text-sm font-medium">Dein Zugangsschlüssel (nur einmal sichtbar)</label>
                <div className="flex gap-2">
                  <Input id="new_key" readOnly value={newKey.access_key} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
                  <Button
                    variant="outline" size="icon"
                    aria-label="Schlüssel kopieren"
                    onClick={() => { navigator.clipboard.writeText(newKey.access_key); toast.success("Kopiert."); }}
                  >
                    <Copy />
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Bewahre den Schlüssel an einem sicheren Ort auf (Passwort-Manager, verschlüsselte Notiz, Ausdruck).
                Ohne ihn ist dein Profil unwiderruflich verloren — niemand kann ihn wiederherstellen.
              </p>
              <Button className="w-full" onClick={() => router.push("/articles")}>
                Schlüssel gesichert – weiter
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
