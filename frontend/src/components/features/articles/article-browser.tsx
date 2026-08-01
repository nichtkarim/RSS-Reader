"use client";

import { useMemo, useState } from "react";
import type { ItemFilter, SortOrder } from "@/lib/types";
import { useItems, useItemStateMutation } from "@/lib/hooks/queries";
import { useUiStore } from "@/lib/stores/ui";
import { useKeyboardShortcuts } from "@/components/layout/keyboard-shortcuts";
import { ArticleListItem } from "./article-list-item";
import { ArticleReader } from "./article-reader";
import { ArticleFilterBar } from "./article-filter-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/states/empty-state";
import { ErrorState } from "@/components/states/error-state";
import { NewItemsBanner } from "@/components/states/new-items-banner";
import { SearchX } from "lucide-react";

export function ArticleBrowser({ filter, feedId, folderId }: { filter: ItemFilter; feedId?: string; folderId?: string }) {
  const [sort, setSort] = useState<SortOrder>("newest");
  const { searchQuery, selectedItemId, setSelectedItemId } = useUiStore();
  const params = useMemo(
    () => ({ filter, feed_id: feedId, folder_id: folderId, search: searchQuery || undefined, sort }),
    [filter, feedId, folderId, searchQuery, sort]
  );
  const { data, isLoading, isError, error, refetch } = useItems(params);
  const stateMutation = useItemStateMutation();

  const items = data?.items ?? [];
  const selected = items.find((i) => i.id === selectedItemId) ?? items[0];

  const idx = items.findIndex((i) => i.id === selected?.id);
  useKeyboardShortcuts({
    onNext: () => items[idx + 1] && setSelectedItemId(items[idx + 1].id),
    onPrev: () => items[idx - 1] && setSelectedItemId(items[idx - 1].id),
    onToggleRead: () => selected && stateMutation.mutate({ id: selected.id, patch: { is_read: !selected.state?.is_read } }),
    onStar: () => selected && stateMutation.mutate({ id: selected.id, patch: { is_starred: !selected.state?.is_starred } }),
    onArchive: () => selected && stateMutation.mutate({ id: selected.id, patch: { is_archived: !selected.state?.is_archived } }),
    onOpenOriginal: () => selected?.canonical_url && window.open(selected.canonical_url, "_blank", "noopener"),
  });

  return (
    <div className="grid h-full grid-cols-1 lg:grid-cols-[minmax(340px,420px)_1fr]">
      <section aria-label="Artikelliste" className="flex min-h-0 flex-col border-r">
        <ArticleFilterBar sort={sort} onSortChange={setSort} />
        <NewItemsBanner />
        <div className="min-h-0 flex-1 overflow-y-auto" role="feed" aria-busy={isLoading}>
          {isLoading &&
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex gap-3 border-b px-4 py-3">
                <Skeleton className="h-16 w-24" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          {isError && <ErrorState message={error?.message} onRetry={() => refetch()} />}
          {!isLoading && !isError && items.length === 0 && (
            <EmptyState
              icon={searchQuery ? SearchX : undefined}
              title={searchQuery ? "Keine Suchergebnisse" : "Keine Artikel"}
              description={searchQuery ? `Keine Treffer für „${searchQuery}“. Passe Filter oder Suchbegriff an.` : "Füge deinen ersten Feed hinzu, um Artikel zu sehen."}
            />
          )}
          {items.map((item) => (
            <ArticleListItem key={item.id} item={item} />
          ))}
        </div>
      </section>
      <section aria-label="Leseansicht" className="hidden min-h-0 lg:block">
        <ArticleReader item={selected} />
      </section>
      {/* Mobile: Vollbild-Reader */}
      {selected && selectedItemId && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-background lg:hidden">
          <button
            type="button"
            onClick={() => setSelectedItemId(null)}
            className="sticky top-0 z-10 w-full border-b bg-card px-4 py-3 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            ← Zurück zur Liste
          </button>
          <ArticleReader item={selected} />
        </div>
      )}
    </div>
  );
}
