"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiRequestError } from "@/lib/api/client";
import type { ItemQueryParams } from "@/lib/types";
import { toast } from "sonner";

export function useFeeds() {
  return useQuery({ queryKey: ["feeds"], queryFn: api.feeds.list });
}

export function useFeed(id: string) {
  return useQuery({ queryKey: ["feeds", id], queryFn: () => api.feeds.get(id), enabled: !!id });
}

export function useItems(params: ItemQueryParams) {
  return useQuery({
    queryKey: ["items", params],
    queryFn: () => api.items.list(params),
    refetchInterval: 60_000,
  });
}

export function useItemStateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { is_read?: boolean; is_starred?: boolean; is_archived?: boolean } }) =>
      api.items.setState(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["items"] }),
    onError: (e: Error) => {
      if (e instanceof ApiRequestError && e.code === "CONFIRM_UNSTAR_OLD") {
        // Wird im Reader als Dialog behandelt – kein Toast
        return;
      }
      toast.error(e.message);
    },
  });
}

export function useBulkAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, action }: { ids: string[]; action: string }) => api.items.bulkAction(ids, action),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["items"] });
      toast.success("Aktion ausgeführt.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useFolders() {
  return useQuery({ queryKey: ["folders"], queryFn: api.folders.list });
}

export function useTags() {
  return useQuery({ queryKey: ["tags"], queryFn: api.tags.list });
}

export function useProviders() {
  return useQuery({ queryKey: ["providers"], queryFn: api.providers.list });
}

export function useCreateFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => api.feeds.create(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feeds"] });
      qc.invalidateQueries({ queryKey: ["items"] });
      toast.success("Feed hinzugefügt.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useCreateYouTubeFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { input: string; folder_id?: string | null }) => api.feeds.createYouTube(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feeds"] });
      qc.invalidateQueries({ queryKey: ["items"] });
      toast.success("YouTube-Kanal hinzugefügt.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDiscoverFeeds() {
  return useMutation({
    mutationFn: (url: string) => api.feeds.discover(url),
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRefreshFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.feeds.refresh(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["feeds"] });
      qc.invalidateQueries({ queryKey: ["items"] });
      toast.success("Aktualisierung gestartet.");
    },
  });
}
