"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Archive, Bookmark, Inbox, Menu, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { SidebarContent } from "./sidebar";

const tabs = [
  { href: "/articles", label: "Alle", icon: Inbox },
  { href: "/articles/unread", label: "Ungelesen", icon: Bookmark },
  { href: "/articles/archive", label: "Archiv", icon: Archive },
  { href: "/settings", label: "Mehr", icon: Settings },
];

export function MobileNav() {
  const pathname = usePathname();
  return (
    <>
      <div className="flex items-center justify-between border-b bg-card px-4 py-2 lg:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Menü öffnen">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SidebarContent />
          </SheetContent>
        </Sheet>
        <span className="font-semibold">RSS Reader</span>
        <span className="w-9" />
      </div>
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-5 w-5" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
