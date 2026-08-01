"use client";

import { useProviders } from "@/lib/hooks/queries";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Rss, Braces, Youtube, Instagram, Webhook, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

const icons: Record<string, React.ComponentType<{ className?: string }>> = {
  rss: Rss,
  json_feed: Braces,
  youtube: Youtube,
  instagram: Instagram,
  webhook: Webhook,
};

export default function IntegrationsPage() {
  const { data: providers, isLoading } = useProviders();

  return (
    <div className="mx-auto max-w-3xl space-y-6 overflow-y-auto p-6">
      <div>
        <h1 className="text-2xl font-semibold">Integrationen</h1>
        <p className="text-sm text-muted-foreground">
          Erweiterbares Provider-System. Neue Plattformen (TikTok, Reddit, Mastodon, Bluesky, GitHub Releases …)
          können als Provider-Adapter nachgerüstet werden – ausschließlich über offizielle APIs oder öffentliche Feeds.
        </p>
      </div>

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {providers?.map((p) => {
          const Icon = icons[p.name] ?? Rss;
          return (
            <Card key={p.name} className={!p.enabled ? "opacity-70" : undefined}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Icon className="h-5 w-5 text-primary" aria-hidden />
                  {p.display_name}
                  {p.enabled ? <Badge>Aktiv</Badge> : <Badge variant="secondary">Deaktiviert</Badge>}
                </CardTitle>
                <CardDescription>{p.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {p.requires_reauth && (
                  <p className="flex items-center gap-2 rounded-md bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400" role="status">
                    <AlertTriangle className="h-4 w-4" aria-hidden />
                    Diese Verbindung erfordert eine erneute Anmeldung.
                  </p>
                )}
                {p.name === "instagram" && !p.enabled && (
                  <p className="text-xs text-muted-foreground">
                    Die Instagram-Anbindung erfolgt ausschließlich über die offizielle Meta-API (OAuth) und nur für
                    unterstützte Business-/Creator-Konten. Feature-Flag: <code>NEXT_PUBLIC_INSTAGRAM_ENABLED</code>.
                    Alternativen: eigener RSS-Feed, autorisierter Drittanbieter-Connector oder manueller Import.
                  </p>
                )}
                {p.name === "youtube" && (
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/feeds/add/youtube">Kanal hinzufügen</Link>
                  </Button>
                )}
                {p.name === "instagram" && p.enabled && (
                  <Button
                    variant="outline" size="sm"
                    onClick={() => toast.info("OAuth-Flow wird serverseitig gestartet, sobald das Backend verbunden ist.")}
                  >
                    Konto verbinden
                  </Button>
                )}
                {(p.name === "rss" || p.name === "json_feed") && (
                  <Button variant="outline" size="sm" asChild>
                    <Link href="/feeds/add">Feed hinzufügen</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
