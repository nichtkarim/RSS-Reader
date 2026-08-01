"use client";

import { useState } from "react";
import { cn, relativeTime, truncate } from "@/lib/utils";
import type { FeedItem } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Star, Archive, Headphones, PlayCircle, FileText } from "lucide-react";
import { useUiStore } from "@/lib/stores/ui";

const mediaIcon = {
  video: PlayCircle,
  audio: Headphones,
  article: FileText,
  image: FileText,
} as const;

function fallbackFaviconUrl(item: FeedItem): string {
  const domain = item.canonical_url;
  if (!domain) return "";
  try {
    const u = new URL(domain);
    return `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=64`;
  } catch {
    return "";
  }
}

export function ArticleListItem({ item }: { item: FeedItem }) {
  const { selectedItemId, setSelectedItemId } = useUiStore();
  const active = selectedItemId === item.id;
  const unread = !item.state?.is_read;
  const MediaIcon = mediaIcon[item.media_type];
  const [imgFailed, setImgFailed] = useState(false);

  const imgSrc = item.thumbnail_url || fallbackFaviconUrl(item);

  return (
    <button
      type="button"
      onClick={() => setSelectedItemId(item.id)}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex w-full items-start gap-3 border-b px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-accent" : "hover:bg-accent/50"
      )}
    >
      {imgSrc && !imgFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imgSrc}
          alt=""
          loading="lazy"
          className="h-16 w-24 shrink-0 rounded-md object-cover bg-muted"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-md bg-muted">
          <MediaIcon className="h-5 w-5 text-muted-foreground" aria-hidden />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="truncate font-medium">{item.feed?.title}</span>
          <span aria-hidden>·</span>
          <time dateTime={item.published_at ?? undefined}>{relativeTime(item.published_at)}</time>
          {item.state?.is_starred && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-label="Gespeichert" />}
          {item.state?.is_archived && <Archive className="h-3.5 w-3.5" aria-label="Archiviert" />}
        </div>
        <p className={cn("mt-0.5 truncate text-sm", unread ? "font-semibold" : "text-muted-foreground")}>
          {item.title}
        </p>
        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
          {truncate(item.summary ?? item.content_text ?? "", 160)}
        </p>
        <div className="mt-1 flex gap-1">
          {unread && <Badge variant="default">Neu</Badge>}
          {item.media_type !== "article" && <Badge variant="secondary">{item.media_type === "video" ? "Video" : "Audio"}</Badge>}
          {item.tags?.map((t) => (
            <Badge key={t.id} variant="outline">{t.name}</Badge>
          ))}
        </div>
      </div>
    </button>
  );
}
