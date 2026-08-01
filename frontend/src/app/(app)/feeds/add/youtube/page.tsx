"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { youtubeAddSchema, type YouTubeAddInput } from "@/lib/validators";
import { parseYouTubeInput } from "@/lib/utils";
import { useCreateYouTubeFeed } from "@/lib/hooks/queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Youtube } from "lucide-react";

export default function AddYouTubePage() {
  const router = useRouter();
  const createYouTubeFeed = useCreateYouTubeFeed();
  const [preview, setPreview] = useState<ReturnType<typeof parseYouTubeInput> | null>(null);

  const { register, handleSubmit, getValues, formState: { errors } } = useForm<YouTubeAddInput>({
    resolver: zodResolver(youtubeAddSchema),
  });

  function onPreview() {
    setPreview(parseYouTubeInput(getValues("input")));
  }

  async function onSubmit(values: YouTubeAddInput) {
    await createYouTubeFeed.mutateAsync({
      input: values.input,
      folder_id: values.folder_id ?? null,
    });
    router.push("/articles");
  }

  const kindLabel: Record<string, string> = {
    handle: "@Handle", channel_id: "Kanal-ID", playlist_id: "Playlist",
    video: "Video", rss_url: "RSS-URL", unknown: "Nicht erkannt",
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 overflow-y-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Youtube className="h-5 w-5 text-primary" aria-hidden /> YouTube-Kanal hinzufügen
          </CardTitle>
          <CardDescription>
            Unterstützt: Kanal-URL, @Handle, Kanal-ID (UC…), Playlist-URL oder -ID (PL…) sowie direkte YouTube-RSS-URLs.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="flex gap-2">
              <div className="flex-1 space-y-1.5">
                <label htmlFor="input" className="sr-only">Kanal, Handle oder Playlist</label>
                <Input
                  id="input"
                  placeholder="@handle, UC…, PL… oder URL"
                  {...register("input")}
                  aria-invalid={!!errors.input}
                />
                {errors.input && <p className="text-xs text-destructive" role="alert">{errors.input.message}</p>}
              </div>
              <Button type="button" variant="outline" onClick={onPreview}>Vorschau</Button>
            </div>

            {preview && (
              <div className="rounded-md border p-4" role="status">
                <div className="flex items-center gap-2">
                  <Badge variant={preview.kind === "unknown" ? "destructive" : "default"}>
                    {kindLabel[preview.kind]}
                  </Badge>
                  <span className="truncate text-sm text-muted-foreground">{preview.value}</span>
                </div>
                {preview.kind === "handle" && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Die Kanal-ID wird beim Speichern serverseitig aufgelöst.
                  </p>
                )}
                {preview.kind === "unknown" && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Eingabe konnte nicht erkannt werden. Beispiele: @Fireship, UCsBjURrPoezykLs9EqgamOA,
                    https://www.youtube.com/playlist?list=PL…
                  </p>
                )}
              </div>
            )}

            <Button type="submit" disabled={createYouTubeFeed.isPending || preview?.kind === "unknown"}>
              {createYouTubeFeed.isPending ? "Speichern…" : "Feed speichern"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
