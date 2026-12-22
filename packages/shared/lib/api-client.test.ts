import { describe, expect, it } from "vitest";
import { dropNulls } from "./api-client";

describe("dropNulls", () => {
  it("removes null properties at any depth and keeps other falsy values", () => {
    expect(
      dropNulls({
        id: "a",
        note: null,
        stock: 0,
        isPaid: false,
        user: null,
        items: [{ product: null, productName: "Set", tags: [] }],
      }),
    ).toEqual({
      id: "a",
      stock: 0,
      isPaid: false,
      items: [{ productName: "Set", tags: [] }],
    });
  });
});
