import { describe, expect, it } from "vitest";
import { PACKAGE_NAME } from "./index.js";

describe("@plotfast/figures — esqueleto", () => {
  it("expõe o nome do pacote", () => {
    expect(PACKAGE_NAME).toBe("@plotfast/figures");
  });
});
