import { describe, expect, it } from "vitest";
import { MODULE_API_VERSION, TARGET_SCHEMA_VERSION } from "./index.js";

describe("@plotfast/sdk — esqueleto", () => {
  it("api de módulos é 1", () => {
    expect(MODULE_API_VERSION).toBe(1);
  });

  it("reexporta a versão de esquema do @plotfast/core", () => {
    expect(TARGET_SCHEMA_VERSION).toBe(2);
  });
});
