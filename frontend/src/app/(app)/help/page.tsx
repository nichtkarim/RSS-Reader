import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Rss, Youtube, Headphones, KeyRound, Globe } from "lucide-react";

const sections = [
  {
    icon: Globe,
    title: "Webseiten & Blogs (RSS / Atom / JSON Feed)",
    steps: [
      "Klicke auf „Feed hinzufügen“.",
      "Gib einfach die Adresse der Website ein, z. B. https://www.tagesschau.de oder https://www.heise.de – die Feed-Adresse musst du nicht kennen.",
      "Die App sucht automatisch nach RSS-, Atom- und JSON-Feeds auf der Seite (Feed-Discovery).",
      "Wähle in der Liste der gefundenen Feeds den passenden aus und klicke „Abonnieren“.",
    ],
    hint: "Falls nichts gefunden wird: Manche Seiten verlinken ihren Feed unten im Footer als „RSS“. Du kannst diese Feed-URL auch direkt einfügen.",
  },
  {
    icon: Headphones,
    title: "Podcasts",
    steps: [
      "Suche auf der Website des Podcasts nach „RSS“, „Feed“ oder „Abonnieren“. Fast jeder Podcast hat einen eigenen Feed.",
      "Kopiere die Feed-Adresse – sie endet oft auf /feed, /feed/mp3, /rss oder /podcast.xml.",
      "Füge sie unter „Feed hinzufügen“ ein und abonniere sie.",
      "Episoden erscheinen mit einem Kopfhörer-Symbol und „Audio“-Markierung. Öffne eine Episode und drücke im Reader auf Play – ganz ohne externe App.",
    ],
    hint: "Beispiele: Logbuch: Netzpolitik → https://logbuch-netzpolitik.de/feed/mp3 · Alternativ funktioniert auch die Feed-Discovery mit der Podcast-Homepage.",
    example: "https://logbuch-netzpolitik.de/feed/mp3",
  },
  {
    icon: Youtube,
    title: "YouTube-Kanäle & Playlists",
    steps: [
      "Öffne „Feed hinzufügen“ → „YouTube-Kanal hinzufügen“.",
      "Gib eine der folgenden Formen ein: den @Handle (z. B. @Fireship), die Kanal-URL, die Kanal-ID (beginnt mit UC…), eine Playlist-URL oder eine Playlist-ID (beginnt mit PL…).",
      "Klicke auf „Vorschau“, um zu prüfen, ob die Eingabe erkannt wurde.",
      "Mit „Feed speichern“ abonnieren – neue Videos erscheinen mit Vorschaubild und lassen sich direkt in der App abspielen.",
    ],
    hint: "Den @Handle findest du auf der Kanalseite in der Adresszeile: youtube.com/@Name. Es werden ausschließlich öffentliche YouTube-Funktionen genutzt.",
    example: "@Fireship",
  },
  {
    icon: Rss,
    title: "Mehrere Feeds auf einmal (Import)",
    steps: [
      "Auf der Seite „Import“ kannst du OPML-Dateien (z. B. aus einem anderen RSS-Reader), CSV- oder JSON-Dateien sowie reine URL-Listen importieren.",
      "OPML erhält deine Ordnerstruktur; Duplikate werden erkannt und übersprungen.",
    ],
  },
  {
    icon: KeyRound,
    title: "Dein Zugangsschlüssel (kein Konto nötig)",
    steps: [
      "Es gibt keine Konten mit E-Mail und Passwort. Beim ersten Start erstellst du einen kryptographischen Zugangsschlüssel (rrk_…).",
      "Der Server speichert nur einen nicht rückrechenbaren Fingerabdruck – dein Schlüssel liegt ausschließlich bei dir.",
      "Mit dem Schlüssel meldest du dich auf jedem Gerät an. Bewahre ihn sicher auf: Ohne Schlüssel ist das Profil unwiderruflich verloren.",
      "In den Einstellungen kannst du ein verschlüsseltes Profil-Backup ablegen. Es ist mit deinem Schlüssel verschlüsselt – der Server kann es nicht lesen (Zero-Knowledge).",
    ],
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 overflow-y-auto p-6">
      <div>
        <h1 className="text-2xl font-semibold">Hilfe & Dokumentation</h1>
        <p className="text-sm text-muted-foreground">
          So fügst du Feeds, Podcasts und YouTube-Kanäle hinzu – Schritt für Schritt.
        </p>
      </div>

      <div className="flex gap-2">
        <Button asChild>
          <Link href="/feeds/add">Feed hinzufügen</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/feeds/add/youtube">YouTube-Kanal hinzufügen</Link>
        </Button>
      </div>

      {sections.map((s) => (
        <Card key={s.title}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <s.icon className="h-5 w-5 text-primary" aria-hidden />
              {s.title}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <ol className="list-decimal space-y-1.5 pl-5 text-sm">
              {s.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
            {s.hint && (
              <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
                💡 {s.hint}
              </p>
            )}
            {s.example && (
              <p className="text-xs">
                <span className="text-muted-foreground">Beispiel: </span>
                <code className="rounded bg-muted px-1.5 py-0.5">{s.example}</code>
              </p>
            )}
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tastenkürzel</CardTitle>
          <CardDescription>Schneller lesen mit der Tastatur – Übersicht jederzeit mit ? erreichbar.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            {[
              ["j", "Nächster Artikel"], ["k", "Vorheriger"], ["m", "Gelesen/Ungelesen"],
              ["s", "Speichern"], ["a", "Archivieren"], ["o", "Original öffnen"],
              ["/", "Suche"], ["?", "Hilfe"],
            ].map(([k, label]) => (
              <li key={k} className="flex items-center gap-2">
                <kbd className="rounded-md border bg-muted px-2 py-0.5 font-mono text-xs">{k}</kbd>
                <span className="text-xs">{label}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
