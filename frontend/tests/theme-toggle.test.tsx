import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ThemeProvider } from "next-themes";

describe("ThemeToggle (Dark Mode)", () => {
  it("rendert einen Button mit aria-label", () => {
    render(
      <ThemeProvider attribute="class" defaultTheme="light">
        <ThemeToggle />
      </ThemeProvider>
    );
    expect(screen.getByRole("button", { name: /mode wechseln/i })).toBeInTheDocument();
  });
});
