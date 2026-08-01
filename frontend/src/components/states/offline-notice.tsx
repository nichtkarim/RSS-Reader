"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export function OfflineNotice() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    setOffline(!navigator.onLine);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  if (!offline) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-amber-500/10 px-4 py-2 text-sm text-amber-700 dark:text-amber-400">
      <WifiOff className="h-4 w-4" aria-hidden />
      Du bist offline. Änderungen werden synchronisiert, sobald die Verbindung wieder steht.
    </div>
  );
}
