import { describe, expect, it } from "vitest";
import { getPolicyPage, POLICY_PAGES } from "./policies";
import { formatPhone } from "./company";

describe("policy pages", () => {
  it("has the four support pages with unique slugs and content", () => {
    expect(POLICY_PAGES.map((page) => page.slug)).toEqual([
      "huong-dan-dat-hang",
      "chinh-sach-doi-tra",
      "chinh-sach-thanh-toan",
      "chinh-sach-bao-mat",
    ]);
    for (const page of POLICY_PAGES) {
      expect(page.sections.length).toBeGreaterThan(0);
    }
  });

  it("throws for an unknown slug", () => {
    expect(() => getPolicyPage("nope")).toThrow();
  });
});

describe("formatPhone", () => {
  it("groups 10-digit numbers and leaves others alone", () => {
    expect(formatPhone("0934907570")).toBe("0934 907 570");
    expect(formatPhone("+84 934")).toBe("+84 934");
  });
});
