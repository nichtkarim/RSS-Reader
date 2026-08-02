import { create } from "zustand";

interface UiState {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  feedsExpanded: boolean;
  setFeedsExpanded: (open: boolean) => void;
  selectedItemId: string | null;
  setSelectedItemId: (id: string | null) => void;
  selectedIds: Set<string>;
  toggleSelected: (id: string) => void;
  clearSelection: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  newItemsCount: number;
  setNewItemsCount: (n: number) => void;
  shortcutsHelpOpen: boolean;
  setShortcutsHelpOpen: (open: boolean) => void;
  readerMode: boolean;
  setReaderMode: (v: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  feedsExpanded: true,
  setFeedsExpanded: (open) => set({ feedsExpanded: open }),
  selectedItemId: null,
  setSelectedItemId: (id) => set({ selectedItemId: id }),
  selectedIds: new Set<string>(),
  toggleSelected: (id) =>
    set((state) => {
      const next = new Set(state.selectedIds);
      if (next.has(id)) next.delete(id); else next.add(id);
      return { selectedIds: next };
    }),
  clearSelection: () => set({ selectedIds: new Set() }),
  searchQuery: "",
  setSearchQuery: (q) => set({ searchQuery: q }),
  newItemsCount: 0,
  setNewItemsCount: (n) => set({ newItemsCount: n }),
  shortcutsHelpOpen: false,
  setShortcutsHelpOpen: (open) => set({ shortcutsHelpOpen: open }),
  readerMode: false,
  setReaderMode: (v) => set({ readerMode: v }),
}));
