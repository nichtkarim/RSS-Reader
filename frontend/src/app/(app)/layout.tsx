"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken } from "@/lib/api/client";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { OfflineNotice } from "@/components/states/offline-notice";
import { ShortcutsHelpDialog } from "@/components/layout/keyboard-shortcuts";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    if (!getAccessToken()) router.replace("/login");
  }, [router]);

  return (
    <div className="flex h-dvh flex-col">
      <OfflineNotice />
      <MobileNav />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="hidden items-center justify-end gap-1 border-b px-4 py-2 lg:flex">
            <ThemeToggle />
          </header>
          <main className="min-h-0 flex-1 overflow-hidden pb-16 lg:pb-0">{children}</main>
        </div>
      </div>
      <ShortcutsHelpDialog />
    </div>
  );
}
