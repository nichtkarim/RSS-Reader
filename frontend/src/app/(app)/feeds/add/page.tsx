"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { discoverSchema, type DiscoverInput } from "@/lib/validators";
import type { DiscoveredFeed } from "@/lib/types";
import { useCreateFeed, useDiscoverFeeds } from "@/lib/hooks/queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Youtube } from "lucide-react";

export default function AddFeedPage() {
  const router = useRouter();
  const [results, setResults] = useState<DiscoveredFeed[] | null>(null);
  const discover = useDiscoverFeeds();
  const createFeed = useCreateFeed();

  const { register, handleSubmit, getValues, formState: { errors } } = useForm<DiscoverInput>({
    resolver: zodResolver(discoverSchema),
  });

  async function onDiscover(values: DiscoverInput) {
    setResults(null);
    const found = await discover.mutateAsync(values.url);
    setResults(found);
  }

  async function onSelect(feed: DiscoveredFeed) {
    await createFeed.mutateAsync({
      feed_url: feed.url,
      source_url: getValues("url"),
      title: feed.title,
      provider: feed.type === "json_feed" ? "json_feed" : "rss",
    });
    router.push("/articles");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 overflow-y-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Feed hinzufügen</CardTitle>
          <CardDescription>
            Gib eine Website- oder Feed-URL ein. Wir suchen automatisch nach verfügbaren RSS-, Atom- und JSON-Feeds.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onDiscover)} className="flex gap-2" noValidate>
            <div className="flex-1 space-y-1.5">
              <label htmlFor="url" className="sr-only">Website- oder Feed-URL</label>
              <Input id="url" type="url" placeholder="https://example.com" {...register("url")} aria-invalid={!!errors.url} />
              {errors.url && <p className="text-xs text-destructive" role="alert">{errors.url.message}</p>}
            </div>
            <Button type="submit" disabled={discover.isPending}>
              {discover.isPending ? "Suche…" : "Feeds suchen"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Youtube className="h-5 w-5" aria-hidden /> YouTube</CardTitle>
          <CardDescription>Kanal oder Playlist mit Vorschau hinzufügen.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" asChild>
            <Link href="/feeds/add/youtube">YouTube-Kanal hinzufügen</Link>
          </Button>
        </CardContent>
      </Card>

      {discover.isPending && (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      )}

      {results && results.length === 0 && (
        <Card>
          <CardContent className="py-6 text-center text-sm text-muted-foreground">
            Auf dieser Seite wurde kein Feed gefunden. Prüfe, ob die Seite einen RSS-, Atom- oder JSON-Feed anbietet,
            oder füge die Feed-URL direkt ein.
          </CardContent>
        </Card>
      )}

      {results && results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Gefundene Feeds</CardTitle>
            <CardDescription>Wähle einen Feed zum Abonnieren aus.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {results.map((f) => (
              <div key={f.url} className="flex items-center justify-between gap-3 rounded-md border p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{f.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{f.url}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{f.type.toUpperCase()}</Badge>
                  <Button size="sm" onClick={() => onSelect(f)} disabled={createFeed.isPending}>
                    Abonnieren
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
