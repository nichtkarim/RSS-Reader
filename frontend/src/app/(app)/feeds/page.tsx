"use client";

import Link from "next/link";
import { useFeeds } from "@/lib/hooks/queries";
import { api } from "@/lib/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/states/empty-state";
import { Rss, Trash2, AlertTriangle, Plus, Youtube, Headphones } from "lucide-react";
import { toast } from "sonner";

const providerIcon = { youtube: Youtube, rss: Rss, json_feed: Rss } as const;

export default function FeedsPage() {
  const { data: feeds, isLoading } = useFeeds();
  const qc = useQueryClient();

  async function onDelete(id: string, title: string) {
    try {
      await api.feeds.remove(id);
      toast.success(`„${title}" entfernt.`);
      qc.invalidateQueries({ queryKey: ["feeds"] });
      qc.invalidateQueries({ queryKey: ["items"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Löschen fehlgeschlagen.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 overflow-y-auto p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Feeds</h1>
          <p className="text-sm text-muted-foreground">Deine abonnierten Quellen verwalten.</p>
        </div>
        <Button asChild>
          <Link href="/feeds/add"><Plus /> Feed hinzufügen</Link>
        </Button>
      </div>

      {isLoading && (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      )}

      {!isLoading && feeds?.length === 0 && (
        <EmptyState
          icon={Rss}
          title="Noch keine Feeds"
          description="Füge deinen ersten RSS-Feed, YouTube-Kanal oder Podcast hinzu."
          action={<Button asChild><Link href="/feeds/add">Feed hinzufügen</Link></Button>}
        />
      )}

      <ul className="space-y-2">
        {feeds?.map((f) => {
          const Icon = providerIcon[f.provider as keyof typeof providerIcon] ?? Rss;
          const isPodcast = f.feed_url.includes("mp3") || f.feed_url.includes("podcast") || f.feed_url.includes("feedburner");
          return (
            <li key={f.id} className="flex items-center gap-3 rounded-lg border bg-card p-4">
              {isPodcast
                ? <Headphones className="h-5 w-5 shrink-0 text-primary" aria-hidden />
                : <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden />}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/feeds/${f.id}`}
                    className="truncate text-sm font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {f.title}
                  </Link>
                  {!f.enabled && <Badge variant="secondary">Deaktiviert</Badge>}
                  {typeof f.unread_count === "number" && f.unread_count > 0 && (
                    <Badge>{f.unread_count} neu</Badge>
                  )}
                </div>
                <p className="truncate text-xs text-muted-foreground">{f.feed_url}</p>
                {f.last_error_message && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400" role="status">
                    <AlertTriangle className="h-3 w-3" aria-hidden />
                    {f.last_error_message}
                  </p>
                )}
              </div>
              <Button
                variant="ghost" size="icon"
                aria-label={`Feed ${f.title} entfernen`}
                onClick={() => onDelete(f.id, f.title)}
              >
                <Trash2 />
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
