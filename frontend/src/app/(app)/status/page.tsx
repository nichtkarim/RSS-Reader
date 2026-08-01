"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle } from "lucide-react";

export default function StatusPage() {
  const { data: health } = useQuery({ queryKey: ["health"], queryFn: api.system.health, refetchInterval: 15_000 });
  const { data: version } = useQuery({ queryKey: ["version"], queryFn: api.system.version });

  const rows = [
    { label: "API", ok: health?.status === "ok", detail: health?.status ?? "unbekannt" },
    { label: "Version", ok: !!version, detail: version?.version ?? "–" },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6 overflow-y-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Systemstatus</CardTitle>
          <CardDescription>Live-Status der Backend-Dienste.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between rounded-md border p-3 text-sm">
              <span className="font-medium">{r.label}</span>
              <span className="flex items-center gap-2">
                {r.ok
                  ? <CheckCircle2 className="h-4 w-4 text-green-500" aria-label="OK" />
                  : <XCircle className="h-4 w-4 text-destructive" aria-label="Fehler" />}
                <Badge variant={r.ok ? "default" : "destructive"}>{r.detail}</Badge>
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
