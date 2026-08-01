"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api/client";
import type { ImportJob } from "@/lib/types";
import { toast } from "sonner";

const importTypes = [
  { value: "opml", label: "OPML", accept: ".opml,.xml", hint: "OPML 1.0/2.0, verschachtelte Ordner bleiben erhalten." },
  { value: "csv", label: "CSV", accept: ".csv", hint: "UTF-8, Felder: feed_title, feed_url, website_url, folder, provider, tags, enabled, refresh_interval_minutes." },
  { value: "json", label: "JSON", accept: ".json", hint: "Dokumentiertes Schema mit schema_version." },
  { value: "urls", label: "URL-Liste", accept: ".txt", hint: "Eine Feed-URL pro Zeile." },
] as const;

export default function ImportPage() {
  const [job, setJob] = useState<ImportJob | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function onImport(type: string) {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const result = await api.imports.create(type, fd);
      setJob(result);
      if (result.status === "completed") toast.success(`Import abgeschlossen: ${result.imported_entries} Feeds importiert.`);
      if (result.status === "partial") toast.warning("Import teilweise erfolgreich – siehe Fehlerbericht.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 overflow-y-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Import</CardTitle>
          <CardDescription>Feeds aus OPML, CSV, JSON oder einer URL-Liste importieren.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="opml">
            <TabsList>
              {importTypes.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>
              ))}
            </TabsList>
            {importTypes.map((t) => (
              <TabsContent key={t.value} value={t.value} className="space-y-4">
                <p className="text-sm text-muted-foreground">{t.hint}</p>
                <div className="space-y-1.5">
                  <label htmlFor={`file-${t.value}`} className="text-sm font-medium">Datei auswählen</label>
                  <input
                    id={`file-${t.value}`}
                    type="file"
                    accept={t.accept}
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:text-primary-foreground"
                  />
                </div>
                <Button onClick={() => onImport(t.value)} disabled={!file || busy}>
                  {busy ? "Importiere…" : `${t.label} importieren`}
                </Button>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {job && (
        <Card role="status" aria-live="polite">
          <CardHeader>
            <CardTitle>Importergebnis</CardTitle>
            <CardDescription>Status: <Badge variant={job.status === "completed" ? "default" : job.status === "partial" ? "secondary" : "destructive"}>{job.status}</Badge></CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{job.imported_entries} importiert · {job.skipped_entries} übersprungen · {job.failed_entries} fehlgeschlagen (von {job.total_entries})</p>
            {job.error_report_json && job.error_report_json.length > 0 && (
              <ul className="rounded-md border p-3 text-xs text-muted-foreground">
                {job.error_report_json.map((err, i) => (
                  <li key={i}>Zeile {err.line}: {err.message}</li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
