import { describe, expect, it } from "vitest";
import { BrowserHost } from "./browser-host.js";
import { prepareTextImport } from "./text-import.js";

describe("BrowserHost text dataset import", () => {
  it("imports binary chunks, exposes metadata only, and preserves undo/redo in a read-write project", async () => {
    const host = new BrowserHost();
    const path = "memory://import.plotfast";
    host.seed(path);
    const { handle } = await host.openProject(path);
    const raw = new TextEncoder().encode("X,Y\n1,2\n3,4\n");
    const prepared = prepareTextImport(raw, { encoding: "auto", delimiter: ",", decimalSeparator: ".", headerLine: 1 });
    const command = {
      kind: "ImportTextDataset" as const, sessionId: "session", rawFileId: "raw", datasetId: "dataset",
      measurementId: "measurement", sourceName: "data.csv", sha256: `sha256:${"a".repeat(64)}`,
      sizeBytes: raw.byteLength,
      options: { encoding: prepared.encoding, delimiter: prepared.delimiter, decimalSeparator: "." as const, headerLine: 1 },
      columns: prepared.columns, nRows: prepared.rowCount, nChunks: prepared.chunks.length,
    };
    await host.beginTextImport(handle, { command, chunkSizes: prepared.chunks.map((chunk) => chunk.byteLength) });
    await host.writeImportChunk(handle, command.sessionId, "raw", 0, 0, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
    for (let index = 0; index < prepared.chunks.length; index += 1) {
      await host.writeImportChunk(handle, command.sessionId, "dataset", index, 0, prepared.chunks[index]!);
    }
    await host.applyCommand(handle, command);
    const tree = await host.projectTree(handle);
    expect(tree.looseMeasurements[0]).toMatchObject({ datasetId: "dataset", nRows: 2, datasetRevision: 1 });
    expect(JSON.stringify(tree)).not.toContain("1,2");
    expect([...new Uint8Array(await host.readChunk(handle, "dataset", 0))]).toEqual([...new Uint8Array(prepared.chunks[0]!)]);
    expect((await host.undo(handle)).applied).toBe(true);
    expect((await host.projectTree(handle)).measurementCount).toBe(0);
    expect((await host.redo(handle)).applied).toBe(true);
    expect((await host.projectTree(handle)).measurementCount).toBe(1);
  });

  it("rejects uploads in a readonly project", async () => {
    const host = new BrowserHost();
    const path = "memory://readonly-import.plotfast";
    host.seed(path, { userVersion: 99 });
    const { handle } = await host.openProject(path);
    await expect(host.beginTextImport(handle, {
      command: { kind: "ImportTextDataset", sessionId: "s", rawFileId: "r", datasetId: "d", measurementId: "m",
        sourceName: "a.csv", sha256: `sha256:${"b".repeat(64)}`, sizeBytes: 1, options: { encoding: "utf-8", delimiter: ",", decimalSeparator: ".", headerLine: null },
        columns: [], nRows: 0, nChunks: 1 }, chunkSizes: [1],
    })).rejects.toThrow(/somente leitura/i);
  });
});
