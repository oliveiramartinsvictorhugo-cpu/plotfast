import { describe, expect, it } from "vitest";
import {
  PLOTFAST_APPLICATION_ID,
  PLOTFAST_EXTENSIONS,
  PLOTFAST_SCHEMA_VERSION,
} from "./index.js";

describe("@plotfast/core — constantes do formato", () => {
  it("application_id é 'PLFT' (0x504C4654)", () => {
    // "PLFT" em ASCII big-endian: 0x50 0x4C 0x46 0x54.
    expect(PLOTFAST_APPLICATION_ID).toBe(0x504c_4654);
  });

  it("versão de esquema de partida é 1", () => {
    expect(PLOTFAST_SCHEMA_VERSION).toBe(1);
  });

  it("extensão do projeto é .plotfast", () => {
    expect(PLOTFAST_EXTENSIONS.project).toBe(".plotfast");
  });
});
