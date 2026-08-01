import { z } from "zod";

export const accessKeySchema = z.object({
  access_key: z.string().min(10, "Bitte deinen Zugangsschlüssel eingeben (rrk_…)."),
});
export type AccessKeyInput = z.infer<typeof accessKeySchema>;

export const addFeedSchema = z.object({
  url: z.string().url("Bitte eine gültige URL eingeben."),
  folder_id: z.string().nullable().optional(),
  refresh_interval_minutes: z.coerce.number().int().min(15, "Mindestens 15 Minuten.").max(1440).default(60),
});
export type AddFeedInput = z.infer<typeof addFeedSchema>;

export const discoverSchema = z.object({
  url: z.string().url("Bitte eine gültige Website-URL eingeben."),
});
export type DiscoverInput = z.infer<typeof discoverSchema>;

export const youtubeAddSchema = z.object({
  input: z.string().min(3, "Bitte Kanal-URL, @Handle, Kanal-ID oder Playlist eingeben."),
  folder_id: z.string().nullable().optional(),
});
export type YouTubeAddInput = z.infer<typeof youtubeAddSchema>;

export const folderSchema = z.object({
  name: z.string().min(1, "Name ist erforderlich.").max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  parent_id: z.string().nullable().optional(),
});
export type FolderInput = z.infer<typeof folderSchema>;

export const tagSchema = z.object({
  name: z.string().min(1, "Name ist erforderlich.").max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
});
export type TagInput = z.infer<typeof tagSchema>;

export const webhookSchema = z.object({
  event_type: z.string().min(1, "Ereignistyp ist erforderlich."),
  callback_url: z.string().url("Bitte eine gültige HTTPS-URL eingeben.").startsWith("https://", "Nur HTTPS erlaubt."),
  active: z.boolean().default(true),
});
export type WebhookInput = z.infer<typeof webhookSchema>;

export const apiKeySchema = z.object({
  name: z.string().min(1, "Name ist erforderlich.").max(80),
  scopes: z.array(z.string()).min(1, "Mindestens ein Scope wählen."),
  expires_in_days: z.coerce.number().int().min(1).max(365).nullable().optional(),
});
export type ApiKeyInput = z.infer<typeof apiKeySchema>;

export const urlListImportSchema = z.object({
  urls: z
    .string()
    .min(1, "Mindestens eine URL angeben.")
    .refine(
      (v) => v.split("\n").map((l) => l.trim()).filter(Boolean).every((l) => /^https?:\/\/.+/.test(l)),
      "Jede Zeile muss eine http(s)-URL sein."
    ),
});
export type UrlListImportInput = z.infer<typeof urlListImportSchema>;

export const settingsSchema = z.object({
  display_name: z.string().min(2).max(80),
  language: z.enum(["de", "en"]),
  timezone: z.string(),
  theme: z.enum(["light", "dark", "system"]),
});
export type SettingsInput = z.infer<typeof settingsSchema>;
