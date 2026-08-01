"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api/client";
import type { ExportJob } from "@/lib/types";
import { toast } from "sonner";
import { Download } from "lucide-react";

const formats = [
  { value: "opml", label: "OPML", hint: "Alle Feeds inkl. Ordnerhierarchie als OPML 2.0." },
  { value: "csv", label: "CSV", hint: "Feeds oder Artikel als UTF-8-CSV (Schutz gegen Formula-Injection)." },
  { value: "json", label: "JSON", hint: "Feeds, Ordner, Tags und optional Artikel inkl. schema_version. Keine Secrets." },
  { value: "json_feed", label: "JSON Feed", hint: "Ausgewählte Artikel im JSON-Feed-Format." },
  { value: "rss", label: "RSS 2.0", hint: "Ausgewählte Artikel als gültiger RSS-2.0-Feed." },
] as const;

export default function ExportPage() {
  const [job, setJob] = useState<ExportJob | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function onExport(format: string) {
    setBusy(format);
    try {
      const result = await api.exports.create(format, {});
      setJob(result);
      toast.success("Export erstellt.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export fehlgeschlagen.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 overflow-y-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Export</CardTitle>
          <CardDescription>Deine Daten gehören dir – exportiere Feeds und Artikel.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {formats.map((f) => (
            <div key={f.value} className="flex items-center justify-between gap-3 rounded-md border p-3">
              <div>
                <p className="text-sm font-medium">{f.label}</p>
                <p className="text-xs text-muted-foreground">{f.hint}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => onExport(f.value)} disabled={busy === f.value}>
                {busy === f.value ? "Exportiere…" : "Exportieren"}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {job && (
        <Card role="status" aria-live="polite">
          <CardHeader>
            <CardTitle>Export verfügbar</CardTitle>
            <CardDescription>
              Format: <Badge>{job.format.toUpperCase()}</Badge> · gültig bis {job.expires_at ? new Date(job.expires_at).toLocaleString("de-DE") : "–"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <a href={api.exports.downloadUrl(job.id)}>
                <Download /> Herunterladen
              </a>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
