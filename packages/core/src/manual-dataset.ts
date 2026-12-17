import type { PlotFastHost } from "./host.js";
import type { DatasetColumn, ProjectHandle } from "./model.js";

/** Create a small editable table with real missing values and no invented measurements. */
export async function createManualDataset(host: PlotFastHost, handle: ProjectHandle, rows = 100): Promise<string> {
  if (!Number.isSafeInteger(rows) || rows < 1 || rows > 10_000) throw new Error("Quantidade de linhas inválida.");
  const source = new TextEncoder().encode("A\tB\n");
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", source));
  const sha256 = `sha256:${Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  const columns: DatasetColumn[] = ["A", "B"].map((name, storageIndex) => ({ id: `column_${storageIndex + 1}`, nameShort: name, nameLong: name, unit: null, comment: null, role: storageIndex === 0 ? "x" : "y", dataType: "numeric", storageIndex }));
  const maskBytes = Math.ceil(rows / 8);
  const payload = new Uint8Array(12 + 2 * (5 + maskBytes + rows * 8));
  payload.set([0x50, 0x46, 0x44, 0x53]);
  const view = new DataView(payload.buffer);
  view.setUint16(4, 1, true); view.setUint32(6, rows, true); view.setUint16(10, 2, true);
  let offset = 12;
  for (let column = 0; column < 2; column++) {
    payload[offset] = 0; view.setUint32(offset + 1, maskBytes + rows * 8, true); offset += 5;
    payload.fill(0xff, offset, offset + maskBytes); offset += maskBytes;
    for (let row = 0; row < rows; row++) view.setFloat64(offset + row * 8, Number.NaN, true);
    offset += rows * 8;
  }
  const sessionId = crypto.randomUUID(), datasetId = crypto.randomUUID();
  const command = { kind: "ImportTextDataset" as const, sessionId, rawFileId: crypto.randomUUID(), datasetId, measurementId: crypto.randomUUID(), sourceName: "Tabela manual", sha256, sizeBytes: source.byteLength, options: { encoding: "utf-8" as const, delimiter: "\t" as const, decimalSeparator: "." as const, headerLine: 1 }, columns, nRows: rows, nChunks: 1 };
  await host.beginTextImport(handle, { command, chunkSizes: [payload.byteLength] });
  try {
    await host.writeImportChunk(handle, sessionId, "raw", 0, 0, source.slice().buffer);
    await host.writeImportChunk(handle, sessionId, "dataset", 0, 0, payload.buffer);
    await host.applyCommand(handle, command);
    return datasetId;
  } catch (error) {
    await host.abortTextImport(handle, sessionId).catch(() => undefined);
    throw error;
  }
}
