"use client";

import { useEffect } from "react";
import { useUiStore } from "@/lib/stores/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const SHORTCUTS = [
  ["j", "Nächster Artikel"],
  ["k", "Vorheriger Artikel"],
  ["m", "Gelesen / Ungelesen"],
  ["s", "Speichern"],
  ["a", "Archivieren"],
  ["o", "Original öffnen"],
  ["/", "Suche fokussieren"],
  ["?", "Tastenkürzel-Hilfe"],
] as const;

export function useKeyboardShortcuts(handlers: {
  onNext?: () => void;
  onPrev?: () => void;
  onToggleRead?: () => void;
  onStar?: () => void;
  onArchive?: () => void;
  onOpenOriginal?: () => void;
}) {
  const { setShortcutsHelpOpen, shortcutsHelpOpen } = useUiStore();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const inInput = ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable;

      if (e.key === "/" && !inInput) {
        e.preventDefault();
        document.querySelector<HTMLInputElement>('[data-search-input]')?.focus();
        return;
      }
      if (inInput) return;

      switch (e.key.toLowerCase()) {
        case "j": handlers.onNext?.(); break;
        case "k": handlers.onPrev?.(); break;
        case "m": handlers.onToggleRead?.(); break;
        case "s": handlers.onStar?.(); break;
        case "a": handlers.onArchive?.(); break;
        case "o": handlers.onOpenOriginal?.(); break;
        case "?": setShortcutsHelpOpen(!shortcutsHelpOpen); break;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handlers, setShortcutsHelpOpen, shortcutsHelpOpen]);
}

export function ShortcutsHelpDialog() {
  const { shortcutsHelpOpen, setShortcutsHelpOpen } = useUiStore();
  return (
    <Dialog open={shortcutsHelpOpen} onOpenChange={setShortcutsHelpOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tastenkürzel</DialogTitle>
          <DialogDescription>Schneller navigieren mit der Tastatur.</DialogDescription>
        </DialogHeader>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SHORTCUTS.map(([key, label]) => (
            <li key={key} className="flex items-center gap-3 text-sm">
              <kbd className="rounded-md border bg-muted px-2 py-0.5 font-mono text-xs">{key}</kbd>
              {label}
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
