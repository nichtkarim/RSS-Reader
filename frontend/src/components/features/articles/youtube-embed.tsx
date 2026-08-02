"use client";

import { useState } from "react";
import { extractYouTubeVideoId } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Play } from "lucide-react";

export function YouTubeEmbed({
  url,
  title,
  privacyEnhanced = true,
  sponsorBlockCompatible = false,
}: {
  url: string;
  title: string;
  privacyEnhanced?: boolean;
  sponsorBlockCompatible?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) return null;

  // SponsorBlock-Erweiterungen erkennen eingebettete Videos auf youtube.com
  // deutlich zuverlässiger als auf youtube-nocookie.com.
  const host = sponsorBlockCompatible ? "www.youtube.com" : (privacyEnhanced ? "www.youtube-nocookie.com" : "www.youtube.com");

  if (!loaded) {
    return (
      <button
        type="button"
        onClick={() => setLoaded(true)}
        aria-label={`Video abspielen: ${title}`}
        className="group relative block aspect-video w-full overflow-hidden rounded-lg bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <span className="absolute inset-0 flex items-center justify-center bg-black/30 transition-colors group-hover:bg-black/40">
          <Play className="h-14 w-14 text-white" aria-hidden />
        </span>
      </button>
    );
  }

  return (
    <iframe
      src={`https://${host}/embed/${videoId}?enablejsapi=1&rel=0&modestbranding=1`}
      title={title}
      loading="lazy"
      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
      className="aspect-video w-full rounded-lg"
    />
  );
}
