import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ImageWithFallback } from "./image-with-fallback";

describe("ImageWithFallback", () => {
  it("renders the image while it loads", () => {
    render(<ImageWithFallback src="https://img.example/a.jpg" alt="Áo A" width={64} height={64} />);
    expect(screen.getByRole("img", { name: "Áo A" }).tagName).toBe("IMG");
  });

  it("swaps to the placeholder when the image fails", () => {
    render(<ImageWithFallback src="https://img.example/a.jpg" alt="Áo A" width={64} height={64} />);
    fireEvent.error(screen.getByRole("img", { name: "Áo A" }));
    const placeholder = screen.getByRole("img", { name: "Áo A" });
    expect(placeholder.tagName).toBe("SPAN");
  });

  it("shows the placeholder when there is no src", () => {
    render(<ImageWithFallback src="" alt="Áo B" width={64} height={64} />);
    expect(screen.getByRole("img", { name: "Áo B" }).tagName).toBe("SPAN");
  });
});
