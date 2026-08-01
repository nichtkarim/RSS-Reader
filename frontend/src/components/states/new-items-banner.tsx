"use client";

import { useUiStore } from "@/lib/stores/ui";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";

export function NewItemsBanner() {
  const { newItemsCount, setNewItemsCount } = useUiStore();
  const qc = useQueryClient();
  if (newItemsCount <= 0) return null;
  return (
    <div className="sticky top-0 z-10 flex justify-center py-2" role="status" aria-live="polite">
      <Button
        size="sm"
        variant="secondary"
        className="shadow-md"
        onClick={() => {
          qc.invalidateQueries({ queryKey: ["items"] });
          setNewItemsCount(0);
        }}
      >
        {newItemsCount} neue {newItemsCount === 1 ? "Beitrag" : "Beiträge"} – jetzt anzeigen
      </Button>
    </div>
  );
}
