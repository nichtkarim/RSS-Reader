"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArticleBrowser } from "@/components/features/articles/article-browser";
import { useFeed, useRefreshFeed } from "@/lib/hooks/queries";
import { api } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RefreshCw, Trash2, AlertTriangle, Headphones, Youtube, Globe, Rss } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const ICON_OPTIONS = [
  { value: "auto", label: "Automatisch", icon: null },
  { value: "podcast", label: "Podcast", icon: Headphones },
  { value: "youtube", label: "YouTube", icon: Youtube },
  { value: "rss", label: "RSS / Feed", icon: Rss },
  { value: "globe", label: "Website", icon: Globe },
];

export default function FeedDetailPage({ params }: { params: { id: string } }) {
  const id = params.id;
  const router = useRouter();
  const qc = useQueryClient();
  const { data: feed } = useFeed(id);
  const refresh = useRefreshFeed();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function onDelete() {
    setDeleting(true);
    try {
      await api.feeds.remove(id);
      toast.success("Feed entfernt.");
      qc.invalidateQueries({ queryKey: ["feeds"] });
      qc.invalidateQueries({ queryKey: ["items"] });
      router.push("/articles");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Löschen fehlgeschlagen.");
      setDeleting(false);
    }
  }

  async function onChangeIcon(val: string) {
    try {
      await api.feeds.update(id, { icon_type: val });
      qc.invalidateQueries({ queryKey: ["feeds"] });
      toast.success("Icon geändert.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Fehler.");
    }
  }

  const currentIcon = (feed?.metadata_json as Record<string, unknown> | null)?.icon_type as string ?? "auto";

  return (
    <div className="flex h-full flex-col">
      {feed && (
        <div className="flex items-center justify-between gap-2 border-b px-4 py-2">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold">{feed.title}</h1>
            {feed.last_error_message && (
              <p className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400" role="status">
                <AlertTriangle className="h-3 w-3" aria-hidden />
                {feed.last_error_message}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>Icon:</span>
              <Select value={currentIcon} onValueChange={onChangeIcon}>
                <SelectTrigger className="h-8 w-[130px] text-xs" aria-label="Feed-Icon auswählen">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ICON_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      <span className="flex items-center gap-2">
                        {opt.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button variant="ghost" size="sm" onClick={() => refresh.mutate(id)}>
              <RefreshCw /> Aktualisieren
            </Button>
            <Button
              variant="ghost" size="sm"
              className="text-destructive hover:text-destructive"
              onClick={() => setConfirmOpen(true)}
            >
              <Trash2 /> Feed entfernen
            </Button>
          </div>
        </div>
      )}
      <div className="min-h-0 flex-1">
        <ArticleBrowser filter="all" feedId={id} />
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Feed entfernen?</DialogTitle>
            <DialogDescription>
              „{feed?.title}“ und alle zugehörigen Artikel werden dauerhaft gelöscht.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Abbrechen</Button>
            <Button variant="destructive" onClick={onDelete} disabled={deleting}>
              {deleting ? "Lösche…" : "Endgültig löschen"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

