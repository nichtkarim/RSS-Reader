"use client";

import { useEffect, useRef, useState } from "react";
import { Headphones, Pause, Play, Rewind, FastForward, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "rr_audio_progress";

function getProgress(src: string): number {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    const data = JSON.parse(raw) as Record<string, number>;
    return data[src] || 0;
  } catch {
    return 0;
  }
}

function saveProgress(src: string, time: number) {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const data = raw ? JSON.parse(raw) as Record<string, number> : {};
    data[src] = time;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch { /* ignore */ }
}

export function AudioPlayer({ src, title }: { src: string; title: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const saved = getProgress(src);
    if (saved > 0 && audioRef.current) {
      audioRef.current.currentTime = saved;
      setCurrentTime(saved);
    }
  }, [src]);

  function onTimeUpdate() {
    if (!audioRef.current) return;
    const t = audioRef.current.currentTime;
    setCurrentTime(t);
    setProgress(duration ? (t / duration) * 100 : 0);
    saveProgress(src, t);
  }

  function onLoadedMetadata() {
    if (!audioRef.current) return;
    setDuration(audioRef.current.duration);
  }

  function jump(sec: number) {
    if (!audioRef.current) return;
    audioRef.current.currentTime = Math.max(0, Math.min(audioRef.current.currentTime + sec, duration));
  }

  function togglePlay() {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setPlaying(!playing);
  }

  function fmt(s: number) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  }

  return (
    <figure className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <figcaption className="sr-only">{title}</figcaption>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        ref={audioRef}
        preload="metadata"
        src={src}
        onTimeUpdate={onTimeUpdate}
        onLoadedMetadata={onLoadedMetadata}
        onEnded={() => setPlaying(false)}
        className="hidden"
      />

      <div className="flex items-center gap-3 p-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Headphones className="h-5 w-5 text-primary" aria-hidden />
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{fmt(currentTime)} / {fmt(duration)}</p>
        </div>

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => jump(-15)} aria-label="15 Sekunden zurück">
            <Rewind className="h-4 w-4" />
          </Button>

          <Button
            variant="default"
            size="icon"
            className="h-10 w-10 rounded-full"
            onClick={togglePlay}
            aria-label={playing ? "Pause" : "Abspielen"}
          >
            {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 ml-0.5 fill-current" />}
          </Button>

          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => jump(30)} aria-label="30 Sekunden vor">
            <FastForward className="h-4 w-4" />
          </Button>

          <Button variant="ghost" size="icon" className="h-8 w-8" asChild aria-label="Herunterladen">
            <a href={src} download target="_blank" rel="noopener noreferrer">
              <Download className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </div>

      {/* Fortschrittsbalken */}
      <div
        className="h-1.5 w-full cursor-pointer bg-muted"
        onClick={(e) => {
          if (!audioRef.current || !duration) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const pct = (e.clientX - rect.left) / rect.width;
          audioRef.current.currentTime = pct * duration;
        }}
        role="progressbar"
        aria-valuenow={progress}
        aria-label="Fortschritt"
      >
        <div className="h-full rounded-full bg-primary transition-all duration-200" style={{ width: `${progress}%` }} />
      </div>
    </figure>
  );
}
