import { describe, expect, it } from "vitest";
import { BrowserHost } from "./browser-host.js";
import { decodeDatasetChunk } from "./dataset-chunk.js";
import type { DatasetColumn } from "./model.js";

const columns: DatasetColumn[] = [{ id: "x", nameShort: "X", nameLong: "X value", unit: "K", comment: "temperature", role: "unassigned", dataType: "numeric" }];

describe("PlotFastHost table edits", () => {
  it("applies an atomic cell batch and restores it through undo/redo", async () => {
    const host = new BrowserHost();
    const path = "memory://table.plotfast";
    const chunk = new Uint8Array(12 + 5 + 1 + 8);
    const view = new DataView(chunk.buffer);
    chunk.set([0x50, 0x46, 0x44, 0x53]); view.setUint16(4, 1, true); view.setUint32(6, 1, true); view.setUint16(10, 1, true);
    chunk[12] = 0; view.setUint32(13, 9, true); view.setFloat64(18, 300, true);
    host.seed(path, { chunks: { d1: [chunk.buffer] }, looseMeasurements: [{
      id: "m1", technique: "Generic", instrumentProfile: null, acquiredAt: null, datasetId: "d1",
      nRows: 1, nChunks: 1, datasetRevision: 1, columns, hasInclusionMask: false,
    }] });
    const { handle } = await host.openProject(path);
    const command = { kind: "EditDatasetCells" as const, datasetId: "d1", edits: [{ chunkIndex: 0, rowIndex: 0, columnId: "x", from: null, to: "301" }] };
    await host.applyCommand(handle, command);
    expect((await host.datasetCellEdits(handle, "d1")).map((edit) => edit.to)).toEqual(["301"]);
    expect(decodeDatasetChunk(await host.readChunk(handle, "d1", 0), columns).columns).toEqual([["301"]]);
    await host.undo(handle);
    expect(await host.datasetCellEdits(handle, "d1")).toEqual([]);
    await host.redo(handle);
    expect((await host.datasetCellEdits(handle, "d1")).map((edit) => edit.to)).toEqual(["301"]);
  });
});
