"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { extractYouTubeVideoId } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Headphones, Pause, Play, ExternalLink, Rewind, FastForward } from "lucide-react";

const STORAGE_KEY = "rr_youtube_audio_progress";

declare global {
  interface Window {
    YT?: {
      Player: new (
        elementId: string,
        config: {
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (event: unknown) => void;
            onStateChange?: (event: unknown) => void;
          };
        }
      ) => {
        playVideo: () => void;
        pauseVideo: () => void;
        stopVideo: () => void;
        seekTo: (seconds: number, allowSeekAhead: boolean) => void;
        getCurrentTime: () => number;
        getDuration: () => number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

function getProgress(videoId: string): number {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    const data = JSON.parse(raw) as Record<string, number>;
    return data[videoId] || 0;
  } catch {
    return 0;
  }
}

function saveProgress(videoId: string, time: number) {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const data = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    data[videoId] = time;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage failures
  }
}

function fmt(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function toYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

function toThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function YouTubeAudioPlayer({ url, title }: { url: string; title: string }) {
  const videoId = extractYouTubeVideoId(url);
  const playerRef = useRef<{
    playVideo: () => void;
    pauseVideo: () => void;
    stopVideo: () => void;
    seekTo: (seconds: number, allowSeekAhead: boolean) => void;
    getCurrentTime: () => number;
    getDuration: () => number;
  } | null>(null);
  const pendingPlayRef = useRef(false);
  const [playerVersion, setPlayerVersion] = useState(0);
  const containerId = useMemo(
    () => `yt-audio-player-${videoId ?? "unknown"}-${playerVersion}-${Math.random().toString(36).slice(2, 8)}`,
    [videoId, playerVersion]
  );
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [resumeAt, setResumeAt] = useState<number | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [fallbackStartAt, setFallbackStartAt] = useState<number>(0);
  const currentTimeRef = useRef(0);
  const readyRef = useRef(false);
  const fallbackTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const fallbackSrc = videoId
    ? `https://www.youtube.com/embed/${videoId}?autoplay=1&controls=1&rel=0&modestbranding=1&playsinline=1&start=${Math.max(0, Math.floor(fallbackStartAt))}`
    : "";

  function getPlayerDuration(): number {
    const p = playerRef.current as unknown as { getDuration?: () => number } | null;
    if (!p || typeof p.getDuration !== "function") return 0;
    const d = p.getDuration();
    return Number.isFinite(d) ? d : 0;
  }

  function getPlayerCurrentTime(): number {
    const p = playerRef.current as unknown as { getCurrentTime?: () => number } | null;
    if (!p || typeof p.getCurrentTime !== "function") return 0;
    const t = p.getCurrentTime();
    return Number.isFinite(t) ? t : 0;
  }

  function safePlay(): boolean {
    const p = playerRef.current as unknown as { playVideo?: () => void } | null;
    if (!p || typeof p.playVideo !== "function") return false;
    p.playVideo();
    return true;
  }

  function safePause(): boolean {
    const p = playerRef.current as unknown as { pauseVideo?: () => void } | null;
    if (!p || typeof p.pauseVideo !== "function") return false;
    p.pauseVideo();
    return true;
  }

  function safeStop(): boolean {
    const p = playerRef.current as unknown as { stopVideo?: () => void } | null;
    if (!p || typeof p.stopVideo !== "function") return false;
    p.stopVideo();
    return true;
  }

  function safeSeek(seconds: number): boolean {
    const p = playerRef.current as unknown as { seekTo?: (s: number, allowSeekAhead: boolean) => void } | null;
    if (!p || typeof p.seekTo !== "function") return false;
    p.seekTo(seconds, true);
    return true;
  }

  function rebuildPlayer() {
    setReady(false);
    readyRef.current = false;
    setPlaying(false);
    playerRef.current = null;
    setPlayerVersion((v) => v + 1);
  }

  useEffect(() => {
    if (!videoId) return;
    const vid = videoId;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    let readyTimeout: ReturnType<typeof setTimeout> | null = null;

    setFallbackMode(false);
    setFallbackStartAt(0);

    function attachPlayer() {
      if (!window.YT?.Player || cancelled) return;
      playerRef.current = new window.YT.Player(containerId, {
        videoId: vid,
        playerVars: {
          autoplay: 0,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            if (!playerRef.current) return;
            setReady(true);
            readyRef.current = true;
            const d = getPlayerDuration();
            setDuration(d);
            const saved = getProgress(vid);
            // Explizites Fortsetzen anbieten statt stillschweigend zu springen.
            if (saved > 10 && d > 0 && saved < Math.max(d - 5, 10)) {
              setResumeAt(saved);
            }
            if (pendingPlayRef.current) {
              pendingPlayRef.current = false;
              if (safePlay()) setPlaying(true);
            }
          },
          onStateChange: (event: any) => {
            // 1 = playing, 2 = paused, 0 = ended
            const state = event?.data;
            if (state === 1) setPlaying(true);
            if (state === 2) setPlaying(false);
            if (state === 0) {
              setPlaying(false);
              saveProgress(vid, 0);
              currentTimeRef.current = 0;
              setCurrentTime(0);
              setResumeAt(null);
            }
          },
        },
      });

      timer = setInterval(() => {
        if (!playerRef.current) return;
        const t = getPlayerCurrentTime();
        const d = getPlayerDuration();
        currentTimeRef.current = t;
        setCurrentTime(t);
        if (d > 0) setDuration(d);
        saveProgress(vid, t);
      }, 1000);

      // Manche Browser/Erweiterungen lassen onReady nie feuern.
      // Dann nach kurzer Zeit auf einen nativen Fallback wechseln.
      readyTimeout = setTimeout(() => {
        if (!readyRef.current && !cancelled) {
          setFallbackMode(true);
        }
      }, 5000);
    }

    function loadApiAndAttach() {
      if (window.YT?.Player) {
        attachPlayer();
        return;
      }
      const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      if (!existing) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(script);
      }
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        attachPlayer();
      };
    }

    loadApiAndAttach();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (readyTimeout) clearTimeout(readyTimeout);
      if (fallbackTimerRef.current) {
        clearInterval(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      saveProgress(vid, currentTimeRef.current);
      safeStop();
      playerRef.current = null;
      setPlaying(false);
      setReady(false);
      readyRef.current = false;
    };
  }, [containerId, videoId]);

  useEffect(() => {
    if (!fallbackMode || !playing || !videoId) {
      if (fallbackTimerRef.current) {
        clearInterval(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      return;
    }

    let cancelled = false;
    let startedAt = Date.now() - currentTimeRef.current * 1000;

    fallbackTimerRef.current = setInterval(() => {
      if (cancelled) return;
      const next = Math.max(0, (Date.now() - startedAt) / 1000);
      currentTimeRef.current = next;
      setCurrentTime(next);
      saveProgress(videoId, next);
    }, 1000);

    return () => {
      cancelled = true;
      if (fallbackTimerRef.current) {
        clearInterval(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, [fallbackMode, playing, videoId]);

  function startAudio() {
    if (!videoId) return;
    if (fallbackMode) {
      const startAt = resumeAt ?? currentTimeRef.current;
      currentTimeRef.current = startAt > 0 ? startAt : 0;
      setCurrentTime(currentTimeRef.current);
      setFallbackStartAt(startAt > 0 ? startAt : 0);
      setPlaying(true);
      return;
    }
    if (!ready || !playerRef.current) {
      pendingPlayRef.current = true;
      setPlaying(true);
      return;
    }
    if (resumeAt && playerRef.current) {
      const next = Math.min(resumeAt, Math.max(duration - 2, 0));
      if (safeSeek(next)) {
        setCurrentTime(next);
        currentTimeRef.current = next;
      }
      setResumeAt(null);
    }
    if (safePlay()) {
      setPlaying(true);
    } else {
      pendingPlayRef.current = true;
      // Instanz war zwar "ready", aber API-Methoden fehlen: neu aufbauen.
      rebuildPlayer();
    }
  }

  function pauseAudio() {
    if (fallbackMode) {
      setPlaying(false);
      return;
    }
    pendingPlayRef.current = false;
    if (safePause()) setPlaying(false);
  }

  function jump(seconds: number) {
    if (fallbackMode) return;
    if (!playerRef.current) return;
    const d = getPlayerDuration() || duration;
    const t = getPlayerCurrentTime() || currentTime;
    const next = Math.max(0, Math.min(t + seconds, d || t + seconds));
    if (safeSeek(next)) {
      setCurrentTime(next);
      currentTimeRef.current = next;
    }
    if (videoId) saveProgress(videoId, next);
  }

  function seekByPercent(pct: number) {
    if (fallbackMode) return;
    if (!playerRef.current || !duration) return;
    const next = Math.max(0, Math.min(duration, (pct / 100) * duration));
    if (safeSeek(next)) {
      setCurrentTime(next);
      currentTimeRef.current = next;
    }
    setResumeAt(null);
    if (videoId) saveProgress(videoId, next);
  }

  function resumeFromSaved() {
    if (fallbackMode) {
      const next = resumeAt ?? 0;
      setFallbackStartAt(next);
      currentTimeRef.current = next;
      setCurrentTime(next);
      setResumeAt(null);
      setPlaying(true);
      return;
    }
    if (!playerRef.current || !resumeAt) return;
    const next = Math.min(resumeAt, Math.max(duration - 2, 0));
    if (safeSeek(next)) {
      setCurrentTime(next);
      currentTimeRef.current = next;
    }
    setResumeAt(null);
    if (safePlay()) setPlaying(true);
  }

  function startFromBeginning() {
    if (fallbackMode) {
      if (videoId) saveProgress(videoId, 0);
      setFallbackStartAt(0);
      currentTimeRef.current = 0;
      setCurrentTime(0);
      setResumeAt(null);
      setPlaying(true);
      return;
    }
    if (!playerRef.current || !videoId) return;
    if (safeSeek(0)) {
      setCurrentTime(0);
      currentTimeRef.current = 0;
    }
    setResumeAt(null);
    saveProgress(videoId, 0);
    if (safePlay()) setPlaying(true);
  }

  if (!videoId) return null;

  return (
    <figure className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <figcaption className="sr-only">YouTube-Audio: {title}</figcaption>

      <div
        id={containerId}
        className="absolute -left-[9999px] top-0 h-[180px] w-[320px] opacity-0 pointer-events-none"
        aria-hidden
      />

      <div className="flex items-center gap-3 p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={toThumbnailUrl(videoId)}
          alt=""
          loading="lazy"
          className="h-12 w-20 shrink-0 rounded object-cover"
        />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">
            {fmt(currentTime)} / {fmt(duration)} · YouTube Audio-Modus {fallbackMode ? "Audio-Fallback aktiv" : (ready ? "bereit" : "verbinde...")}
          </p>
        </div>

      {fallbackMode && (
        <div className="absolute -left-[9999px] top-0 h-px w-px overflow-hidden" aria-hidden>
          <iframe
            key={fallbackSrc}
            src={fallbackSrc}
            title={`YouTube Audio Fallback: ${title}`}
            className="h-full w-full"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => jump(-15)} aria-label="15 Sekunden zurück">
            <Rewind className="h-4 w-4" />
          </Button>

          <Button
            variant={playing ? "default" : "outline"}
            size="icon"
            className="h-10 w-10 rounded-full"
            onClick={() => (playing ? pauseAudio() : startAudio())}
            aria-label={playing ? "Audio pausieren" : "Audio starten"}
          >
            {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 ml-0.5 fill-current" />}
          </Button>

          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => jump(30)} aria-label="30 Sekunden vor">
            <FastForward className="h-4 w-4" />
          </Button>

          <Button variant="ghost" size="icon" className="h-8 w-8" asChild aria-label="Auf YouTube öffnen">
            <a href={toYouTubeWatchUrl(videoId)} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </div>

      {resumeAt && !playing && (
        <div className="flex flex-wrap items-center gap-2 border-t px-3 py-2 text-xs text-muted-foreground">
          <span>Zuletzt gehoert bis {fmt(resumeAt)}.</span>
          <Button size="sm" variant="outline" onClick={resumeFromSaved}>Fortsetzen bei {fmt(resumeAt)}</Button>
          <Button size="sm" variant="ghost" onClick={startFromBeginning}>Von vorne</Button>
        </div>
      )}

      <div
        className="h-1.5 w-full cursor-pointer bg-muted"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const pct = ((e.clientX - rect.left) / rect.width) * 100;
          seekByPercent(pct);
        }}
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="YouTube Audio Fortschritt"
      >
        <div className="h-full rounded-full bg-primary transition-all duration-200" style={{ width: `${progress}%` }} />
      </div>

      <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
        <Headphones className="h-3.5 w-3.5" />
        <span>Abspielen wie Podcast (Audio-only Bedienoberfläche)</span>
      </div>
    </figure>
  );
}
