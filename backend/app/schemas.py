from datetime import datetime

from pydantic import BaseModel, Field, HttpUrl


class KeyLoginIn(BaseModel):
    access_key: str = Field(min_length=10)


class ProfileBackupIn(BaseModel):
    encrypted_profile: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: str
    public_key: str
    display_name: str
    role: str
    language: str
    timezone: str
    theme: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class FeedCreateIn(BaseModel):
    feed_url: str
    source_url: str | None = None
    title: str | None = None
    provider: str = "rss"
    folder_id: str | None = None
    refresh_interval_minutes: int = Field(default=60, ge=15, le=1440)
    metadata_json: dict | None = None


class YouTubeCreateIn(BaseModel):
    input: str = Field(min_length=2)
    folder_id: str | None = None


class FeedUpdateIn(BaseModel):
    title: str | None = None
    folder_id: str | None = None
    enabled: bool | None = None
    refresh_interval_minutes: int | None = Field(default=None, ge=15, le=1440)
    icon_type: str | None = Field(default=None, pattern="^(auto|podcast|youtube|rss|globe)$")
    hide_shorts: bool | None = None


class FeedOut(BaseModel):
    id: str
    owner_id: str
    folder_id: str | None
    provider: str
    title: str
    description: str | None
    source_url: str
    feed_url: str
    website_url: str | None
    icon_url: str | None
    image_url: str | None
    language: str | None
    refresh_interval_minutes: int
    next_refresh_at: datetime | None
    last_checked_at: datetime | None
    last_success_at: datetime | None
    last_error_at: datetime | None
    last_error_message: str | None
    enabled: bool
    metadata_json: dict | None
    unread_count: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DiscoverIn(BaseModel):
    url: HttpUrl


class DiscoveredOut(BaseModel):
    title: str
    url: str
    type: str


class StateOut(BaseModel):
    user_id: str
    feed_item_id: str
    is_read: bool
    is_starred: bool
    is_archived: bool
    read_at: datetime | None
    starred_at: datetime | None
    archived_at: datetime | None

    model_config = {"from_attributes": True}


class ItemStateIn(BaseModel):
    is_read: bool | None = None
    is_starred: bool | None = None
    is_archived: bool | None = None
    confirm: bool = False  # true = "ja, trotzdem entspeichern/löschen"


class ItemShortFlagIn(BaseModel):
    is_short: bool


class BulkActionIn(BaseModel):
    ids: list[str]
    action: str  # mark_read | mark_unread | star | unstar | archive | unarchive


class FeedRef(BaseModel):
    id: str
    title: str
    icon_url: str | None
    provider: str


class ItemOut(BaseModel):
    id: str
    feed_id: str
    external_id: str | None
    guid: str | None
    title: str
    author: str | None
    summary: str | None
    content_html: str | None
    content_text: str | None
    canonical_url: str | None
    media_type: str
    media_url: str | None
    thumbnail_url: str | None
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime
    is_short: bool = False
    is_short_manual: bool | None = None
    feed: FeedRef | None = None
    state: StateOut | None = None

    model_config = {"from_attributes": True}


class FolderIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    color: str | None = None
    parent_id: str | None = None


class FolderOut(BaseModel):
    id: str
    user_id: str
    parent_id: str | None
    name: str
    color: str | None
    icon: str | None
    sort_order: int

    model_config = {"from_attributes": True}


class TagIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    color: str | None = None


class TagOut(BaseModel):
    id: str
    user_id: str
    name: str
    color: str | None

    model_config = {"from_attributes": True}


class ProviderOut(BaseModel):
    name: str
    display_name: str
    description: str
    supports_discovery: bool
    supports_oauth: bool
    supports_webhooks: bool
    enabled: bool
    requires_reauth: bool = False
