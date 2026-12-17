import { describe, expect, it } from "vitest";
import { BrowserHost, prepareTextImport } from "@plotfast/core";
import { resolveProjectData } from "./figure-adapter.js";

describe("figure adapter after text dataset import", () => {
  it("builds a live X/Y series from the just-imported project tree", async () => {
    const host = new BrowserHost();
    const path = "memory://figure-import.plotfast";
    host.seed(path);
    const { handle } = await host.openProject(path);
    const raw = new TextEncoder().encode("Tempo,Sinal\n0,2\n1,4\n2,6\n");
    const prepared = prepareTextImport(raw, {
      encoding: "auto", delimiter: ",", decimalSeparator: ".", headerLine: 1,
    });
    const command = {
      kind: "ImportTextDataset" as const,
      sessionId: "session-import",
      rawFileId: "raw-import",
      datasetId: "dataset-import",
      measurementId: "measurement-import",
      sourceName: "linear.csv",
      sha256: `sha256:${"a".repeat(64)}`,
      sizeBytes: raw.byteLength,
      options: { encoding: prepared.encoding, delimiter: prepared.delimiter, decimalSeparator: "." as const, headerLine: 1 },
      columns: prepared.columns,
      nRows: prepared.rowCount,
      nChunks: prepared.chunks.length,
    };
    await host.beginTextImport(handle, { command, chunkSizes: prepared.chunks.map((chunk) => chunk.byteLength) });
    await host.writeImportChunk(handle, command.sessionId, "raw", 0, 0, raw.slice().buffer);
    for (let index = 0; index < prepared.chunks.length; index += 1) {
      await host.writeImportChunk(handle, command.sessionId, "dataset", index, 0, prepared.chunks[index]!);
    }
    await host.applyCommand(handle, command);

    const { resolver, spec } = await resolveProjectData(host, handle);
    const series = spec.panels.flatMap((panel) => panel.series);
    expect(series).toHaveLength(1);
    expect(series[0]).toMatchObject({ datasetId: "dataset-import", xColumn: "column_1", yColumn: "column_2" });
    expect([...resolver.resolve("dataset-import")!.columns.column_1!]).toEqual([0, 1, 2]);
    expect([...resolver.resolve("dataset-import")!.columns.column_2!]).toEqual([2, 4, 6]);
  });
});
