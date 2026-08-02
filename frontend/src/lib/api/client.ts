import type {
  ApiError, ApiKey, DiscoveredFeed, ExportJob, Feed, FeedItem, Folder,
  ImportJob, ItemQueryParams, Paginated, ProviderCapabilities, Tag, User,
  WebhookDelivery, WebhookSubscription,
} from "@/lib/types";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
export const MOCK_MODE = false;

export class ApiRequestError extends Error {
  code: string;
  requestId: string;
  details: Record<string, unknown>;
  constructor(err: ApiError["error"]) {
    super(err.message);
    this.code = err.code;
    this.requestId = err.request_id;
    this.details = err.details;
  }
}

let accessToken: string | null = null;
export function setAccessToken(token: string | null) {
  accessToken = token;
  if (typeof window !== "undefined") {
    if (token) sessionStorage.setItem("rr_token", token);
    else sessionStorage.removeItem("rr_token");
  }
}
export function getAccessToken(): string | null {
  if (accessToken) return accessToken;
  if (typeof window !== "undefined") {
    accessToken = sessionStorage.getItem("rr_token");
  }
  return accessToken;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    let payload: ApiError | null = null;
    try { payload = await res.json(); } catch { /* ignore */ }
    if (payload?.error) throw new ApiRequestError(payload.error);
    throw new ApiRequestError({
      code: "HTTP_" + res.status,
      message: res.statusText || "Unbekannter Fehler",
      details: {},
      request_id: res.headers.get("x-request-id") ?? "unknown",
    });
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

// ---------------- Öffentliche API ----------------

interface TokenResponse { access_token: string }
interface RegisterResponse { access_key: string; public_key: string; access_token: string; notice: string }

export const api = {
  auth: {
    me: () => request<User>("/auth/me"),
    register: async () => {
      const r = await request<RegisterResponse>("/auth/register", { method: "POST" });
      setAccessToken(r.access_token);
      return r;
    },
    login: async (accessKey: string) => {
      const t = await request<TokenResponse>("/auth/login", { method: "POST", body: JSON.stringify({ access_key: accessKey }) });
      setAccessToken(t.access_token);
      return request<User>("/auth/me");
    },
    logout: async () => { setAccessToken(null); },
    getBackup: () => request<{ encrypted_profile: string | null }>("/auth/backup"),
    putBackup: (encrypted_profile: string) =>
      request<void>("/auth/backup", { method: "PUT", body: JSON.stringify({ encrypted_profile }) }),
  },
  feeds: {
    list: () => request<Feed[]>("/feeds"),
    get: (id: string) => request<Feed>(`/feeds/${id}`),
    create: (body: Record<string, unknown>) =>
      request<Feed>("/feeds", { method: "POST", body: JSON.stringify(body) }),
    createYouTube: (body: { input: string; folder_id?: string | null }) =>
      request<Feed>("/feeds/youtube", { method: "POST", body: JSON.stringify(body) }),
    update: (id: string, body: Record<string, unknown>) =>
      request<Feed>(`/feeds/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    remove: (id: string) => request<void>(`/feeds/${id}`, { method: "DELETE" }),
    discover: (url: string) =>
      request<DiscoveredFeed[]>("/feeds/discover", { method: "POST", body: JSON.stringify({ url }) }),
    refresh: (id: string) =>
      request<{ new_items: number }>(`/feeds/${id}/refresh`, { method: "POST" }),
    refreshAll: () =>
      request<{ new_items: number }>("/feeds/refresh-all", { method: "POST" }),
  },
  items: {
    list: (params: ItemQueryParams = {}) => {
      const qs = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)])
      );
      return request<Paginated<FeedItem>>(`/items?${qs}`);
    },
    get: (id: string) => request<FeedItem>(`/items/${id}`),
    setState: (id: string, patch: { is_read?: boolean; is_starred?: boolean; is_archived?: boolean }) =>
      request<FeedItem>(`/items/${id}/state`, { method: "PATCH", body: JSON.stringify(patch) }),
    setShortFlag: (id: string, is_short: boolean) =>
      request<FeedItem>(`/items/${id}/short`, { method: "PATCH", body: JSON.stringify({ is_short }) }),
    bulkAction: (ids: string[], action: string) =>
      request<void>("/items/bulk-action", { method: "POST", body: JSON.stringify({ ids, action }) }),
  },
  folders: {
    list: () => request<Folder[]>("/folders"),
    create: (body: Record<string, unknown>) =>
      request<Folder>("/folders", { method: "POST", body: JSON.stringify(body) }),
    update: (id: string, body: Record<string, unknown>) =>
      request<Folder>(`/folders/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    remove: (id: string) => request<void>(`/folders/${id}`, { method: "DELETE" }),
  },
  tags: {
    list: () => request<Tag[]>("/tags"),
    create: (body: Record<string, unknown>) =>
      request<Tag>("/tags", { method: "POST", body: JSON.stringify(body) }),
    update: (id: string, body: Record<string, unknown>) =>
      request<Tag>(`/tags/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    remove: (id: string) => request<void>(`/tags/${id}`, { method: "DELETE" }),
  },
  imports: {
    create: (type: string, body: FormData | Record<string, unknown>) =>
      request<ImportJob>(`/imports/${type}`, {
        method: "POST",
        body: body instanceof FormData ? body : JSON.stringify(body),
      }),
    get: (id: string) => request<ImportJob>(`/imports/${id}`),
  },
  exports: {
    create: (format: string, filters: Record<string, unknown>) =>
      request<ExportJob>(`/exports/${format}`, { method: "POST", body: JSON.stringify(filters) }),
    get: (id: string) => request<ExportJob>(`/exports/${id}`),
    downloadUrl: (id: string) => `${BASE_URL}/exports/${id}/download`,
  },
  webhooks: {
    list: () => request<WebhookSubscription[]>("/webhooks"),
    create: (body: Record<string, unknown>) =>
      request<WebhookSubscription & { secret: string }>("/webhooks", { method: "POST", body: JSON.stringify(body) }),
    remove: (id: string) => request<void>(`/webhooks/${id}`, { method: "DELETE" }),
    test: (id: string) => request<void>(`/webhooks/${id}/test`, { method: "POST" }),
    deliveries: (id: string) => request<WebhookDelivery[]>(`/webhooks/${id}/deliveries`),
    retry: (deliveryId: string) => request<void>(`/webhooks/deliveries/${deliveryId}/retry`, { method: "POST" }),
  },
  apiKeys: {
    list: () => request<ApiKey[]>("/api-keys"),
    create: (body: Record<string, unknown>) =>
      request<ApiKey & { key: string }>("/api-keys", { method: "POST", body: JSON.stringify(body) }),
    revoke: (id: string) => request<void>(`/api-keys/${id}/revoke`, { method: "POST" }),
  },
  providers: {
    list: () => request<ProviderCapabilities[]>("/providers"),
    connect: (name: string) => request<{ redirect_url: string }>(`/providers/${name}/connect`, { method: "POST" }),
    disconnect: (name: string) => request<void>(`/providers/${name}/connection`, { method: "DELETE" }),
  },
  system: {
    health: () => request<{ status: string }>("/health"),
    version: () => request<{ version: string }>("/version"),
  },
};
