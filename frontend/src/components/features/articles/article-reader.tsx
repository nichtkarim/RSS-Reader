"use client";

import { useEffect, useState } from "react";
import { Archive, ArchiveRestore, BookOpen, ExternalLink, Star, LetterText, Clapperboard, Headphones } from "lucide-react";
import type { FeedItem } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { YouTubeEmbed } from "./youtube-embed";
import { AudioPlayer } from "./audio-player";
import { YouTubeAudioPlayer } from "./youtube-audio-player";
import { useItemStateMutation } from "@/lib/hooks/queries";
import { useUiStore } from "@/lib/stores/ui";
import { EmptyState } from "@/components/states/empty-state";
import { api, ApiRequestError } from "@/lib/api/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const YT_AUDIO_MODE_KEY = "rr_youtube_audio_mode";

type UnstarBtnProps = {
  item: FeedItem;
  s: FeedItem["state"];
  qc: ReturnType<typeof useQueryClient>;
  mutation: ReturnType<typeof useItemStateMutation>;
  setConfirmUnstarOpen: (v: boolean) => void;
};

function UnstarButton({ item, s, qc, mutation, setConfirmUnstarOpen }: UnstarBtnProps) {
  async function handleClick() {
    if (s?.is_starred) {
      try {
        await api.items.setState(item.id, { is_starred: false });
        qc.invalidateQueries({ queryKey: ["items"] });
      } catch (e) {
        if (e instanceof ApiRequestError && e.code === "CONFIRM_UNSTAR_OLD") {
          setConfirmUnstarOpen(true);
          return;
        }
        throw e;
      }
    } else {
      mutation.mutate({ id: item.id, patch: { is_starred: true } });
    }
  }

  return (
    <Button
      variant="outline" size="sm"
      aria-pressed={!!s?.is_starred}
      onClick={handleClick}
    >
      <Star className={s?.is_starred ? "fill-amber-400 text-amber-400" : ""} />
      {s?.is_starred ? "Gespeichert" : "Speichern"}
    </Button>
  );
}

export function ArticleReader({ item }: { item: FeedItem | undefined }) {
  const mutation = useItemStateMutation();
  const qc = useQueryClient();
  const { readerMode, setReaderMode } = useUiStore();
  const [confirmUnstarOpen, setConfirmUnstarOpen] = useState(false);
  const [youtubeAudioMode, setYouTubeAudioMode] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(YT_AUDIO_MODE_KEY);
      setYouTubeAudioMode(raw === "1");
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(YT_AUDIO_MODE_KEY, youtubeAudioMode ? "1" : "0");
    } catch {
      // ignore
    }
  }, [youtubeAudioMode]);

  if (!item) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Kein Artikel ausgewählt"
        description="Wähle einen Artikel aus der Liste, um ihn hier zu lesen. Mit J/K navigierst du per Tastatur."
      />
    );
  }

  const s = item.state;

  return (
    <article className="mx-auto h-full max-w-3xl overflow-y-auto px-6 py-6">
      <header className="mb-4">
        <p className="text-sm text-muted-foreground">
          {item.feed?.title}
          {item.author && <> · {item.author}</>}
          {item.published_at && <> · <time dateTime={item.published_at}>{formatDate(item.published_at)}</time></>}
        </p>
        <h1 className="mt-1 text-2xl font-semibold leading-tight">{item.title}</h1>
        <div className="mt-3 flex flex-wrap gap-2" role="toolbar" aria-label="Artikelaktionen">
          <Button
            variant="outline" size="sm"
            aria-pressed={!!s?.is_read}
            onClick={() => mutation.mutate({ id: item.id, patch: { is_read: !s?.is_read } })}
          >
            <BookOpen /> {s?.is_read ? "Als ungelesen markieren" : "Als gelesen markieren"}
          </Button>
          <UnstarButton item={item} s={s} qc={qc} mutation={mutation} setConfirmUnstarOpen={setConfirmUnstarOpen} />
          <Button
            variant="outline" size="sm"
            aria-pressed={!!s?.is_archived}
            onClick={() => mutation.mutate({ id: item.id, patch: { is_archived: !s?.is_archived } })}
          >
            {s?.is_archived ? <ArchiveRestore /> : <Archive />}
            {s?.is_archived ? "Wiederherstellen" : "Archivieren"}
          </Button>
          {item.media_type === "video" && (
            <Button
              variant="outline" size="sm"
              aria-pressed={item.is_short}
              onClick={async () => {
                try {
                  await api.items.setShortFlag(item.id, !item.is_short);
                  qc.invalidateQueries({ queryKey: ["items"] });
                  toast.success(!item.is_short ? "Als Short markiert." : "Short-Markierung entfernt.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Fehler.");
                }
              }}
            >
              <Clapperboard />
              {item.is_short ? "Short-Markierung entfernen" : "Als Short markieren"}
            </Button>
          )}
          {item.media_type === "video" && (
            <Button
              variant="outline"
              size="sm"
              aria-pressed={youtubeAudioMode}
              onClick={() => setYouTubeAudioMode((v) => !v)}
            >
              <Headphones />
              {youtubeAudioMode ? "Videoansicht" : "Als Audio abspielen"}
            </Button>
          )}
          {item.canonical_url && (
            <Button variant="ghost" size="sm" asChild>
              <a href={item.canonical_url} target="_blank" rel="noopener noreferrer">
                <ExternalLink /> Original öffnen
              </a>
            </Button>
          )}
          <Button
            variant="ghost" size="sm"
            aria-pressed={readerMode}
            onClick={() => setReaderMode(!readerMode)}
          >
            <LetterText /> {readerMode ? "Normalansicht" : "Reader Mode"}
          </Button>
        </div>
      </header>

      {!readerMode && <Separator className="my-4" />}

      {!readerMode && item.media_type === "video" && item.media_url && (
        <div className="mb-6">
          {youtubeAudioMode ? (
            <YouTubeAudioPlayer url={item.media_url} title={item.title} />
          ) : (
            <YouTubeEmbed url={item.media_url} title={item.title} privacyEnhanced={false} sponsorBlockCompatible />
          )}
        </div>
      )}
      {!readerMode && item.media_type === "audio" && item.media_url && (
        <div className="mb-6">
          <AudioPlayer src={item.media_url} title={item.title} />
        </div>
      )}

      <div
        className={readerMode ? "max-w-none text-lg leading-relaxed" : "prose-reader"}
        // Inhalt wurde serverseitig sanitisiert
        dangerouslySetInnerHTML={{ __html: item.content_html ?? `<p>${item.summary ?? ""}</p>` }}
      />

      {/* Dialog: Alten Artikel entspeichern bestätigen */}
      <Dialog open={confirmUnstarOpen} onOpenChange={setConfirmUnstarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Artikel entspeichern?</DialogTitle>
            <DialogDescription>
              Dieser Artikel ist über 30 Tage alt. Ohne Speicherung wird er bei der nächsten Aktualisierung dauerhaft gelöscht.
              Möchtest du ihn trotzdem entspeichern?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmUnstarOpen(false)}>Abbrechen</Button>
            <Button variant="destructive" onClick={async () => {
              try {
                await api.items.setState(item!.id, { is_starred: false, confirm: true } as any);
                qc.invalidateQueries({ queryKey: ["items"] });
                setConfirmUnstarOpen(false);
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Fehler.");
              }
            }}>
              Trotzdem entspeichern
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}
