import { describe, expect, it } from "vitest";
import { extractYouTubeVideoId, parseYouTubeInput, stripTrackingParams, detectMediaType } from "@/lib/utils";

describe("extractYouTubeVideoId", () => {
  it("extrahiert IDs aus watch-URLs", () => {
    expect(extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });
  it("extrahiert IDs aus youtu.be- und Shorts-URLs", () => {
    expect(extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(extractYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });
  it("gibt null bei ungültigen URLs zurück", () => {
    expect(extractYouTubeVideoId("https://example.com")).toBeNull();
    expect(extractYouTubeVideoId(null)).toBeNull();
  });
});

describe("parseYouTubeInput", () => {
  it("erkennt @Handles", () => {
    expect(parseYouTubeInput("@Fireship")).toEqual({ kind: "handle", value: "Fireship" });
  });
  it("erkennt Kanal-IDs", () => {
    const id = "UCsBjURrPoezykLs9EqgamOA";
    expect(parseYouTubeInput(id)).toEqual({ kind: "channel_id", value: id });
    expect(parseYouTubeInput(`https://www.youtube.com/channel/${id}`)).toEqual({ kind: "channel_id", value: id });
    expect(parseYouTubeInput(`https://www.youtube.com/channel/${id}/videos`)).toEqual({ kind: "channel_id", value: id });
  });
  it("erkennt Playlists", () => {
    expect(parseYouTubeInput("https://www.youtube.com/playlist?list=PLabc123").kind).toBe("playlist_id");
    expect(parseYouTubeInput("https://www.youtube.com/playlist?list=UUabc123").kind).toBe("playlist_id");
  });
  it("erkennt Handle-URLs", () => {
    expect(parseYouTubeInput("https://www.youtube.com/@Fireship")).toEqual({ kind: "handle", value: "Fireship" });
    expect(parseYouTubeInput("https://www.youtube.com/@Fireship/videos")).toEqual({ kind: "handle", value: "Fireship" });
  });
  it("gibt unknown bei ungültiger Eingabe zurück", () => {
    expect(parseYouTubeInput("xyz").kind).toBe("unknown");
  });
});

describe("stripTrackingParams", () => {
  it("entfernt utm-Parameter", () => {
    const out = stripTrackingParams("https://example.com/a?utm_source=x&id=1&fbclid=y");
    expect(out).toContain("id=1");
    expect(out).not.toContain("utm_source");
    expect(out).not.toContain("fbclid");
  });
  it("gibt ungültige URLs unverändert zurück", () => {
    expect(stripTrackingParams("kein-link")).toBe("kein-link");
  });
});

describe("detectMediaType", () => {
  it("erkennt YouTube als Video", () => {
    expect(detectMediaType("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("video");
  });
  it("erkennt MP3 als Audio", () => {
    expect(detectMediaType("https://cdn.example.com/ep.mp3")).toBe("audio");
  });
  it("Standard ist article", () => {
    expect(detectMediaType("https://example.com/post")).toBe("article");
  });
});
