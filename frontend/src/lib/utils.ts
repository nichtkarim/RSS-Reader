import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatDistanceToNow, format, parseISO } from "date-fns";
import { de } from "date-fns/locale";
import type { MediaType } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true, locale: de });
  } catch {
    return "";
  }
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return format(parseISO(iso), "dd.MM.yyyy HH:mm", { locale: de });
  } catch {
    return "";
  }
}

/** Extrahiert die YouTube-Video-ID aus gängigen URL-Formaten. */
export function extractYouTubeVideoId(url: string | null | undefined): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /^([A-Za-z0-9_-]{11})$/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

/** Erkennt YouTube-Kanal-Eingaben: @Handle, Channel-ID, URLs. */
export function parseYouTubeInput(input: string): {
  kind: "handle" | "channel_id" | "playlist_id" | "video" | "rss_url" | "unknown";
  value: string;
} {
  const v = input.trim();
  if (/^@[\w.-]+$/.test(v)) return { kind: "handle", value: v.slice(1) };
  if (/^UC[\w-]{22}$/.test(v)) return { kind: "channel_id", value: v };
  if (/^(PL|UU|LL|RD|OL)[\w-]+$/.test(v)) return { kind: "playlist_id", value: v };
  const channelMatch = v.match(/youtube\.(?:com|com\.br|de|co\.uk|fr|es|it|nl|pl|ru|jp|kr|ca|au|co\.jp|in)\/channel\/(UC[\w-]{22})(?:[/?#]|$)/i);
  if (channelMatch) return { kind: "channel_id", value: channelMatch[1] };
  const handleMatch = v.match(/youtube\.(?:com|com\.br|de|co\.uk|fr|es|it|nl|pl|ru|jp|kr|ca|au|co\.jp|in)\/\@([\w.-]+)(?:[/?#]|$)/i);
  if (handleMatch) return { kind: "handle", value: handleMatch[1] };
  const playlistMatch = v.match(/[?&]list=((?:PL|UU|LL|RD|OL)[\w-]+)/i);
  if (playlistMatch) return { kind: "playlist_id", value: playlistMatch[1] };
  const channelUrlHandle = v.match(/youtube\.(?:com|com\.br|de|co\.uk|fr|es|it|nl|pl|ru|jp|kr|ca|au|co\.jp|in)\/c\/([\w.-]+)(?:[/?#]|$)/i);
  if (channelUrlHandle) return { kind: "handle", value: channelUrlHandle[1] };
  const userUrlHandle = v.match(/youtube\.(?:com|com\.br|de|co\.uk|fr|es|it|nl|pl|ru|jp|kr|ca|au|co\.jp|in)\/user\/([\w.-]+)(?:[/?#]|$)/i);
  if (userUrlHandle) return { kind: "handle", value: userUrlHandle[1] };
  if (v.includes("youtube.com/feeds/videos.xml")) return { kind: "rss_url", value: v };
  const videoId = extractYouTubeVideoId(v);
  if (videoId) return { kind: "video", value: videoId };
  return { kind: "unknown", value: v };
}

export function detectMediaType(url: string | null | undefined): MediaType {
  if (!url) return "article";
  if (extractYouTubeVideoId(url)) return "video";
  if (/\.(mp3|m4a|ogg|opus|wav)(\?|$)/i.test(url)) return "audio";
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return "video";
  if (/\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(url)) return "image";
  return "article";
}

/** Entfernt gängige Tracking-Parameter aus einer URL. */
export function stripTrackingParams(url: string): string {
  try {
    const u = new URL(url);
    const blocked = [/^utm_/i, /^fbclid$/i, /^gclid$/i, /^mc_/i, /^ref$/i];
    for (const key of Array.from(u.searchParams.keys())) {
      if (blocked.some((re) => re.test(key))) u.searchParams.delete(key);
    }
    return u.toString();
  } catch {
    return url;
  }
}

export function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}
