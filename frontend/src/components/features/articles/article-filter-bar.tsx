"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { SortOrder } from "@/lib/types";
import { useUiStore } from "@/lib/stores/ui";

export function ArticleFilterBar({
  sort,
  onSortChange,
}: {
  sort: SortOrder;
  onSortChange: (s: SortOrder) => void;
}) {
  const { searchQuery, setSearchQuery } = useUiStore();
  return (
    <div className="flex items-center gap-2 border-b px-4 py-2">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden />
        <Input
          data-search-input
          type="search"
          role="searchbox"
          aria-label="Artikel durchsuchen"
          placeholder="Suchen… (Taste /)"
          className="pl-9"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>
      <Select value={sort} onValueChange={(v) => onSortChange(v as SortOrder)}>
        <SelectTrigger className="w-44" aria-label="Sortierung">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="newest">Neueste zuerst</SelectItem>
          <SelectItem value="oldest">Älteste zuerst</SelectItem>
          <SelectItem value="feed_name">Feedname</SelectItem>
          <SelectItem value="recently_imported">Zuletzt importiert</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
