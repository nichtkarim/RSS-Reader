import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-6xl font-bold text-muted-foreground">404</p>
      <h1 className="text-xl font-semibold">Seite nicht gefunden</h1>
      <p className="text-sm text-muted-foreground">Die angeforderte Seite existiert nicht oder wurde verschoben.</p>
      <Button asChild>
        <Link href="/articles">Zur Übersicht</Link>
      </Button>
    </div>
  );
}
