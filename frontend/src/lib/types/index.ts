// Typdefinitionen passend zur REST-API /api/v1

export type Role = "USER" | "ADMIN";
export type Theme = "light" | "dark" | "system";
export type MediaType = "article" | "video" | "audio" | "image";
export type ProviderName = "rss" | "json_feed" | "youtube" | "instagram" | "webhook";
export type ItemFilter = "all" | "unread" | "starred" | "archived";
export type SortOrder = "newest" | "oldest" | "feed_name" | "recently_imported";

export interface User {
  id: string;
  public_key: string;
  display_name: string;
  role: Role;
  language: string;
  timezone: string;
  theme: Theme;
  created_at: string;
  updated_at: string;
}

export interface Folder {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  color: string | null;
  icon: string | null;
  sort_order: number;
}

export interface Feed {
  id: string;
  owner_id: string;
  folder_id: string | null;
  provider: ProviderName;
  title: string;
  description: string | null;
  source_url: string;
  feed_url: string;
  website_url: string | null;
  icon_url: string | null;
  image_url: string | null;
  language: string | null;
  refresh_interval_minutes: number;
  next_refresh_at: string | null;
  last_checked_at: string | null;
  last_success_at: string | null;
  last_error_at: string | null;
  last_error_message: string | null;
  enabled: boolean;
  metadata_json: Record<string, unknown> | null;
  unread_count?: number;
  created_at: string;
  updated_at: string;
}

export interface FeedItem {
  id: string;
  feed_id: string;
  external_id: string | null;
  guid: string | null;
  title: string;
  author: string | null;
  summary: string | null;
  content_html: string | null;
  content_text: string | null;
  canonical_url: string | null;
  media_type: MediaType;
  media_url: string | null;
  thumbnail_url: string | null;
  published_at: string | null;
  updated_at: string;
  created_at: string;
  is_short: boolean;
  is_short_manual?: boolean | null;
  // angereichert clientseitig
  feed?: Pick<Feed, "id" | "title" | "icon_url" | "provider">;
  state?: UserFeedItemState;
  tags?: Tag[];
}

export interface UserFeedItemState {
  user_id: string;
  feed_item_id: string;
  is_read: boolean;
  is_starred: boolean;
  is_archived: boolean;
  read_at: string | null;
  starred_at: string | null;
  archived_at: string | null;
}

export interface Tag {
  id: string;
  user_id: string;
  name: string;
  color: string | null;
}

export interface WebhookSubscription {
  id: string;
  user_id: string;
  event_type: string;
  callback_url: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WebhookDelivery {
  id: string;
  webhook_subscription_id: string;
  event_id: string;
  payload_json: Record<string, unknown>;
  attempt: number;
  status: "pending" | "delivered" | "failed" | "dead_letter";
  response_status: number | null;
  response_body_excerpt: string | null;
  next_retry_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

export interface ApiKey {
  id: string;
  user_id: string;
  name: string;
  scopes: string[];
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface ImportJob {
  id: string;
  user_id: string;
  type: "opml" | "csv" | "json" | "urls";
  file_name: string | null;
  status: "pending" | "running" | "completed" | "partial" | "failed";
  total_entries: number;
  imported_entries: number;
  skipped_entries: number;
  failed_entries: number;
  error_report_json: { line?: number; message: string }[] | null;
  created_at: string;
  finished_at: string | null;
}

export interface ExportJob {
  id: string;
  user_id: string;
  format: "opml" | "csv" | "json" | "json_feed" | "rss";
  filters_json: Record<string, unknown> | null;
  status: "pending" | "running" | "completed" | "failed";
  file_path: string | null;
  expires_at: string | null;
  created_at: string;
  finished_at: string | null;
}

export interface ProviderCapabilities {
  name: ProviderName;
  display_name: string;
  description: string;
  supports_discovery: boolean;
  supports_oauth: boolean;
  supports_webhooks: boolean;
  enabled: boolean;
  requires_reauth?: boolean;
}

export interface DiscoveredFeed {
  title: string;
  url: string;
  type: "rss" | "atom" | "json_feed";
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details: Record<string, unknown>;
    request_id: string;
  };
}

export interface Paginated<T> {
  items: T[];
  next_cursor: string | null;
  total?: number;
}

export interface ItemQueryParams {
  filter?: ItemFilter;
  feed_id?: string;
  folder_id?: string;
  tag_id?: string;
  provider?: ProviderName;
  media_type?: MediaType;
  search?: string;
  sort?: SortOrder;
  date_from?: string;
  date_to?: string;
  cursor?: string;
  limit?: number;
}
