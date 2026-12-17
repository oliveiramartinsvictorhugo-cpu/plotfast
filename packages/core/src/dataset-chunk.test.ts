import { describe, expect, it } from "vitest";
import { applyDatasetCellEditsToChunk, decodeDatasetChunk } from "./dataset-chunk.js";
import type { DatasetColumn } from "./model.js";

describe("decodeDatasetChunk", () => {
  it("decodes numeric and text columns while preserving missing cells", () => {
    const columns: DatasetColumn[] = [
      { id: "x", nameShort: "X", nameLong: "X", unit: null, comment: null, role: "x", dataType: "numeric", storageIndex: 0 },
      { id: "label", nameShort: "Label", nameLong: "Label", unit: null, comment: null, role: "label", dataType: "text", storageIndex: 1 },
    ];
    const bytes = new Uint8Array(12 + 5 + 17 + 5 + 10);
    const view = new DataView(bytes.buffer);
    bytes.set([0x50, 0x46, 0x44, 0x53]); view.setUint16(4, 1, true); view.setUint32(6, 2, true); view.setUint16(10, 2, true);
    let offset = 12; bytes[offset] = 0; view.setUint32(offset + 1, 17, true); offset += 5;
    view.setFloat64(offset + 1, 1.5, true); view.setFloat64(offset + 9, Number.NaN, true); bytes[offset] = 2; offset += 17;
    bytes[offset] = 1; view.setUint32(offset + 1, 10, true); offset += 5;
    view.setUint32(offset + 1, 1, true); view.setUint32(offset + 5, 0xffff_ffff, true); bytes.set(new TextEncoder().encode("a"), offset + 9);
    expect(decodeDatasetChunk(bytes.buffer, columns).columns).toEqual([["1.5", null], ["a", null]]);
    expect(decodeDatasetChunk(bytes.buffer, [...columns].reverse()).columns).toEqual([["a", null], ["1.5", null]]);
    const added: DatasetColumn = { id: "new", nameShort: "C", nameLong: "C", unit: null, comment: null, role: "unassigned", dataType: "numeric", virtual: true, storageIndex: -1 };
    expect(decodeDatasetChunk(bytes.buffer, [...columns, added]).columns[2]).toEqual([null, null]);
    const materialized = applyDatasetCellEditsToChunk(bytes.buffer, [...columns, added], [{ chunkIndex: 0, rowIndex: 0, columnId: "new", from: null, to: "42" }], 0);
    expect(decodeDatasetChunk(materialized, [...columns, added]).columns[2]).toEqual(["42", null]);
  });
});
