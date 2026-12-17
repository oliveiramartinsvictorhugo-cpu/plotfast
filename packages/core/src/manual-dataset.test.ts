import { describe, expect, it } from "vitest";
import { BrowserHost } from "./browser-host.js";
import { decodeDatasetChunk } from "./dataset-chunk.js";
import { createManualDataset } from "./manual-dataset.js";

describe("manual table", () => {
  it("creates editable missing numeric cells with one reversible import", async () => {
    const host = new BrowserHost();
    const opened = await host.createProject("manual.plotfast");
    const id = await createManualDataset(host, opened.handle, 3);
    const measurement = (await host.projectTree(opened.handle)).looseMeasurements.find((item) => item.datasetId === id)!;
    expect(measurement.nRows).toBe(3);
    expect(decodeDatasetChunk(await host.readChunk(opened.handle, id, 0), measurement.columns!)).toEqual({ rowCount: 3, columns: [[null, null, null], [null, null, null]] });
    await host.undo(opened.handle);
    expect((await host.projectTree(opened.handle)).looseMeasurements.some((item) => item.datasetId === id)).toBe(false);
  });
});
