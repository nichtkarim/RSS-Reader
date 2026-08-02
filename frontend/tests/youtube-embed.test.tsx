import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { YouTubeEmbed } from "@/components/features/articles/youtube-embed";

describe("YouTubeEmbed", () => {
  it("rendert Lazy-Load-Platzhalter statt iframe", () => {
    render(<YouTubeEmbed url="https://www.youtube.com/watch?v=dQw4w9WgXcQ" title="Testvideo" />);
    expect(screen.queryByTitle("Testvideo")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /video abspielen/i })).toBeInTheDocument();
  });

  it("lädt iframe mit youtube-nocookie bei Klick (Privacy-Enhanced)", async () => {
    render(<YouTubeEmbed url="https://www.youtube.com/watch?v=dQw4w9WgXcQ" title="Testvideo" privacyEnhanced />);
    await userEvent.click(screen.getByRole("button", { name: /video abspielen/i }));
    const iframe = screen.getByTitle("Testvideo");
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?enablejsapi=1&rel=0&modestbranding=1");
  });

  it("nutzt youtube.com im SponsorBlock-Kompatibilitätsmodus", async () => {
    render(
      <YouTubeEmbed
        url="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        title="Testvideo"
        privacyEnhanced
        sponsorBlockCompatible
      />
    );
    await userEvent.click(screen.getByRole("button", { name: /video abspielen/i }));
    const iframe = screen.getByTitle("Testvideo");
    expect(iframe).toHaveAttribute("src", "https://www.youtube.com/embed/dQw4w9WgXcQ?enablejsapi=1&rel=0&modestbranding=1");
  });

  it("rendert nichts bei ungültiger URL", () => {
    const { container } = render(<YouTubeEmbed url="https://example.com" title="X" />);
    expect(container).toBeEmptyDOMElement();
  });
});
