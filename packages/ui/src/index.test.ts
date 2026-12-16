import { describe, expect, it } from "vitest";
import { PACKAGE_NAME } from "./index.js";

describe("@plotfast/ui — esqueleto", () => {
  it("expõe o nome do pacote", () => {
    expect(PACKAGE_NAME).toBe("@plotfast/ui");
  });
});
