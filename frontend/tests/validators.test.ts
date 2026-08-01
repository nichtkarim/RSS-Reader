import { describe, expect, it } from "vitest";
import { addFeedSchema, webhookSchema, urlListImportSchema } from "@/lib/validators";

describe("Formular-Validierung", () => {
  it("addFeed: begrenzt Refresh-Intervall", () => {
    expect(addFeedSchema.safeParse({ url: "https://example.com/feed", refresh_interval_minutes: 5 }).success).toBe(false);
    expect(addFeedSchema.safeParse({ url: "https://example.com/feed", refresh_interval_minutes: 60 }).success).toBe(true);
  });

  it("webhook: erlaubt nur HTTPS", () => {
    expect(webhookSchema.safeParse({ event_type: "item.created", callback_url: "http://example.com/h", active: true }).success).toBe(false);
    expect(webhookSchema.safeParse({ event_type: "item.created", callback_url: "https://example.com/h", active: true }).success).toBe(true);
  });

  it("urlListImport: jede Zeile muss eine http(s)-URL sein", () => {
    expect(urlListImportSchema.safeParse({ urls: "https://a.de/feed\nhttps://b.de/rss" }).success).toBe(true);
    expect(urlListImportSchema.safeParse({ urls: "https://a.de/feed\nftp://b.de" }).success).toBe(false);
  });
});
