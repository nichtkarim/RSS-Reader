"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive, Bookmark, BookOpen, FileDown, FileUp, Folder, Inbox, Plug, Rss, Settings, Tag,
  Youtube, Headphones, Globe,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useFeeds, useFolders, useTags } from "@/lib/hooks/queries";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const mainNav = [
  { href: "/articles", label: "Alle Artikel", icon: Inbox },
  { href: "/articles/unread", label: "Ungelesen", icon: Rss },
  { href: "/articles/starred", label: "Gespeichert", icon: Bookmark },
  { href: "/articles/archive", label: "Archiv", icon: Archive },
];

const bottomNav = [
  { href: "/help", label: "Hilfe & Doku", icon: BookOpen },
  { href: "/import", label: "Import", icon: FileUp },
  { href: "/export", label: "Export", icon: FileDown },
  { href: "/integrations", label: "Integrationen", icon: Plug },
  { href: "/settings", label: "Einstellungen", icon: Settings },
];

function NavLink({ href, label, icon: Icon, count }: { href: string; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(href + "/");
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      <span className="flex-1 truncate">{label}</span>
      {typeof count === "number" && count > 0 && (
        <Badge variant="secondary" className="ml-auto">{count}</Badge>
      )}
    </Link>
  );
}

export function SidebarContent() {
  const { data: feeds } = useFeeds();
  const { data: folders } = useFolders();
  const { data: tags } = useTags();
  const unreadTotal = feeds?.reduce((s, f) => s + (f.unread_count ?? 0), 0);

  return (
    <nav aria-label="Hauptnavigation" className="flex h-full flex-col gap-1 overflow-y-auto p-3">
      <Link href="/" className="mb-2 flex items-center gap-2 px-3 py-2 font-semibold">
        <Rss className="h-5 w-5 text-primary" aria-hidden />
        RSS Reader
      </Link>

      {mainNav.map((item) => (
        <NavLink
          key={item.href}
          {...item}
          count={item.href === "/articles/unread" ? unreadTotal : undefined}
        />
      ))}

      <Separator className="my-2" />
      <p className="px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Ordner</p>
      <NavLink href="/folders" label="Ordner verwalten" icon={Folder} />
      {folders?.map((f) => (
        <NavLink key={f.id} href={`/folders/${f.id}`} label={f.name} icon={Folder} />
      ))}

      <Separator className="my-2" />
      <p className="px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Feeds</p>
      <NavLink href="/feeds" label="Feeds verwalten" icon={Rss} />
      {feeds?.map((f) => {
        const meta = (f.metadata_json as Record<string, unknown> | null) || {};
        const iconType = (meta.icon_type as string) || meta.feed_type as string || "";
        const FeedIcon = iconType === "youtube" || f.provider === "youtube" ? Youtube
          : iconType === "podcast" ? Headphones
          : iconType === "rss" || iconType === "globe" ? Globe
          : Rss;
        return (
          <NavLink key={f.id} href={`/feeds/${f.id}`} label={f.title} icon={FeedIcon} count={f.unread_count} />
        );
      })}
      <NavLink href="/feeds/add" label="Feed hinzufügen" icon={FileUp} />

      <Separator className="my-2" />
      <p className="px-3 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Tags</p>
      <NavLink href="/tags" label="Tags verwalten" icon={Tag} />
      {tags?.map((t) => (
        <NavLink key={t.id} href={`/tags#${t.id}`} label={t.name} icon={Tag} />
      ))}

      <div className="mt-auto">
        <Separator className="my-2" />
        {bottomNav.map((item) => (
          <NavLink key={item.href} {...item} />
        ))}
      </div>
    </nav>
  );
}

export function Sidebar() {
  return (
    <aside className="hidden w-64 shrink-0 border-r bg-card lg:block">
      <SidebarContent />
    </aside>
  );
}
