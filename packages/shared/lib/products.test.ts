import { describe, expect, it } from "vitest";
import { productImageForColor } from "./products";

const product = {
  image: "cover.webp",
  images: [
    { url: "white.webp", color: "white" as const, position: 0 },
    { url: "blue.webp", color: "blue" as const, position: 1 },
  ],
};

describe("productImageForColor", () => {
  it("picks the picture in the chosen colour", () => {
    expect(productImageForColor(product, "blue")).toBe("blue.webp");
  });

  it("falls back to the cover for a colour with no picture, or no colour", () => {
    expect(productImageForColor(product, "red")).toBe("cover.webp");
    expect(productImageForColor(product, undefined)).toBe("cover.webp");
    expect(productImageForColor({ image: "cover.webp" }, "blue")).toBe("cover.webp");
  });
});
