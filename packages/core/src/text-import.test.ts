import { describe, expect, it } from "vitest";
import { DATASET_CHUNK_FORMAT_VERSION, prepareTextImport } from "./text-import.js";

function source(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

describe("text import preview and binary dataset blocks", () => {
  it("detects delimiter/header, quotes fields and preserves absent values in binary64 blocks", () => {
    const prepared = prepareTextImport(source('Tempo;Contagem;Nota\r\n0,5;4;"pico; A"\r\n1,0;;fim\r\n'), {
      encoding: "auto", delimiter: "auto", decimalSeparator: ",", headerLine: 1,
    });
    expect(prepared.encoding).toBe("utf-8");
    expect(prepared.delimiter).toBe(";");
    expect(prepared.columns.map((column) => column.dataType)).toEqual(["numeric", "numeric", "text"]);
    expect(prepared.previewRows).toEqual([["0,5", "4", "pico; A"], ["1,0", null, "fim"]]);
    expect(prepared.errors).toEqual([]);
    expect(prepared.chunks).toHaveLength(1);
    const bytes = new Uint8Array(prepared.chunks[0]!);
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x46, 0x44, 0x53]);
    const view = new DataView(bytes.buffer);
    expect(view.getUint16(4, true)).toBe(DATASET_CHUNK_FORMAT_VERSION);
    expect(view.getUint32(6, true)).toBe(2);
    expect(view.getUint16(10, true)).toBe(3);
    const firstColumnPayloadStart = 17;
    expect(view.getFloat64(firstColumnPayloadStart + 1, true)).toBe(0.5);
  });

  it("reports line/column errors rather than padding an inconsistent record for import", () => {
    const prepared = prepareTextImport(source("x,y\n1,2\n3\n"), {
      encoding: "auto", delimiter: ",", decimalSeparator: ".", headerLine: 1,
    });
    expect(prepared.errors).toContainEqual({ line: 3, column: 2, message: "Esperadas 2 colunas, encontradas 1." });
    expect(prepared.chunks).toEqual([]);
  });

  it("decodes Latin-1 exactly and handles quoted line breaks", () => {
    const bytes = Uint8Array.from([0x6e, 0x6f, 0x6d, 0x65, 0x2c, 0x76, 0x61, 0x6c, 0x6f, 0x72, 0x0a,
      0x63, 0x61, 0x66, 0xe9, 0x2c, 0x22, 0x61, 0x0a, 0x62, 0x22]);
    const prepared = prepareTextImport(bytes, {
      encoding: "latin1", delimiter: ",", decimalSeparator: ".", headerLine: 1,
    });
    expect(prepared.previewRows).toEqual([["café", "a\nb"]]);
    expect(prepared.errors).toEqual([]);
  });

  it("reports unterminated quotes with the source line", () => {
    const prepared = prepareTextImport(source("x,y\n1,\"open"), {
      encoding: "auto", delimiter: ",", decimalSeparator: ".", headerLine: 1,
    });
    expect(prepared.errors[0]).toMatchObject({ line: 2, column: 2 });
  });

  it("imports tab-separated numeric rows with Windows CRLF endings and no header", () => {
    const prepared = prepareTextImport(source("5\t210.48285374040623\r\n5.05\t230.48158615601432\r\n5.1\t235.97042298361967"), {
      encoding: "auto", delimiter: "auto", decimalSeparator: ".", headerLine: null,
    });
    expect(prepared.delimiter).toBe("\t");
    expect(prepared.rowCount).toBe(3);
    expect(prepared.columns.map((column) => column.dataType)).toEqual(["numeric", "numeric"]);
    expect(prepared.errors).toEqual([]);
  });
});
