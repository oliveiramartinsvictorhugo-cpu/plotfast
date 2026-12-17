import type { DatasetColumn } from "./model.js";

const MAGIC = [0x50, 0x46, 0x44, 0x53];

export interface DecodedDatasetChunk {
  rowCount: number;
  columns: (string | null)[][];
}

/** Decode one bounded PFDS v1 block; the caller retains ownership of the buffer. */
export function decodeDatasetChunk(buffer: ArrayBuffer, metadata: readonly DatasetColumn[]): DecodedDatasetChunk {
  const view = new DataView(buffer);
  if (buffer.byteLength < 12 || MAGIC.some((byte, index) => view.getUint8(index) !== byte)
    || view.getUint16(4, true) !== 1) {
    throw new Error("Bloco tabular inválido ou incompatível com os cabeçalhos.");
  }
  const rows = view.getUint32(6, true);
  const physicalCount = view.getUint16(10, true);
  const stored = physicalCount === metadata.length ? metadata : metadata.filter((column) => !column.virtual);
  if (stored.length !== physicalCount) throw new Error("Bloco tabular incompatível com os cabeçalhos físicos.");
  const maskBytes = Math.ceil(rows / 8);
  let offset = 12;
  const decoder = new TextDecoder();
  const storageOrder = metadata.map((column, index) => ({ column, index })).filter(({ column }) => stored.includes(column)).sort((a, b) => (a.column.storageIndex ?? a.index) - (b.column.storageIndex ?? b.index));
  const result: (string | null)[][] = Array.from({ length: metadata.length }, () => Array.from({ length: rows }, () => null));
  for (const { column, index: metadataIndex } of storageOrder) {
    if (offset + 5 > buffer.byteLength) throw new Error("Bloco tabular truncado.");
    const type = view.getUint8(offset);
    const size = view.getUint32(offset + 1, true);
    const start = offset + 5;
    const end = start + size;
    if (end > buffer.byteLength || type !== (column.dataType === "numeric" ? 0 : 1)) throw new Error("Formato de coluna incompatível.");
    let cursor = start + maskBytes;
    const values: (string | null)[] = [];
    if (type === 0) {
      if (size !== maskBytes + rows * 8) throw new Error("Tamanho de coluna numérica inválido.");
      for (let row = 0; row < rows; row += 1) {
        const missing = (view.getUint8(start + (row >> 3)) & (1 << (row & 7))) !== 0;
        const value = view.getFloat64(cursor + row * 8, true);
        values.push(missing || !Number.isFinite(value) ? null : String(value));
      }
    } else {
      if (size < maskBytes + rows * 4) throw new Error("Tamanho de coluna textual inválido.");
      const lengths = cursor;
      cursor += rows * 4;
      for (let row = 0; row < rows; row += 1) {
        const missing = (view.getUint8(start + (row >> 3)) & (1 << (row & 7))) !== 0;
        const length = view.getUint32(lengths + row * 4, true);
        if (length === 0xffff_ffff) { values.push(null); continue; }
        if (cursor + length > end) throw new Error("Texto de célula truncado.");
        values.push(missing ? null : decoder.decode(new Uint8Array(buffer, cursor, length)));
        cursor += length;
      }
      if (cursor !== end) throw new Error("Dados textuais excedem o bloco.");
    }
    result[metadataIndex] = values;
    offset = end;
  }
  if (offset !== buffer.byteLength) throw new Error("Há bytes excedentes no bloco tabular.");
  return { rowCount: rows, columns: result };
}

/** Materialize derived edits over a raw chunk without changing the stored source bytes. */
export function applyDatasetCellEditsToChunk(buffer: ArrayBuffer, metadata: readonly DatasetColumn[], edits: readonly import("./model.js").DatasetCellEdit[], chunkIndex: number): ArrayBuffer {
  if (edits.length === 0) return buffer;
  const decoded = decodeDatasetChunk(buffer, metadata);
  const indexes = new Map(metadata.map((column, index) => [column.id, index]));
  for (const edit of edits) {
    if (edit.chunkIndex !== chunkIndex) continue;
    const column = indexes.get(edit.columnId);
    if (edit.columnId === "__included__") continue;
    if (column === undefined || edit.rowIndex >= decoded.rowCount) throw new Error("Edição derivada fora dos limites do bloco.");
    decoded.columns[column]![edit.rowIndex] = edit.to;
  }
  const maskBytes = Math.ceil(decoded.rowCount / 8);
  const encoder = new TextEncoder();
  const storageOrder = metadata.map((column, index) => ({ column, index })).sort((a, b) => (a.column.storageIndex ?? a.index) - (b.column.storageIndex ?? b.index));
  const payloads = storageOrder.map(({ column, index }) => {
    const values = decoded.columns[index]!;
    const mask = new Uint8Array(maskBytes);
    if (column.dataType === "numeric") {
      const data = new Uint8Array(decoded.rowCount * 8); const view = new DataView(data.buffer);
      values.forEach((value, row) => {
        const parsed = value === null || value.trim() === "" ? null : Number(value);
        if (parsed === null || !Number.isFinite(parsed)) mask[row >> 3] = mask[row >> 3]! | (1 << (row & 7));
        view.setFloat64(row * 8, parsed !== null && Number.isFinite(parsed) ? parsed : Number.NaN, true);
      });
      return { type: 0, parts: [mask, data] };
    }
    const encoded = values.map((value, row) => {
      if (value === null) mask[row >> 3] = mask[row >> 3]! | (1 << (row & 7));
      return value === null ? null : encoder.encode(value);
    });
    const lengths = new Uint8Array(decoded.rowCount * 4); const view = new DataView(lengths.buffer);
    encoded.forEach((value, row) => view.setUint32(row * 4, value?.byteLength ?? 0xffff_ffff, true));
    const parts: Uint8Array[] = [mask, lengths];
    for (const value of encoded) if (value !== null) parts.push(value);
    return { type: 1, parts };
  });
  const total = 12 + payloads.reduce((sum, payload) => sum + 5 + payload.parts.reduce((partSum, part) => partSum + part.byteLength, 0), 0);
  const output = new Uint8Array(total); output.set([0x50, 0x46, 0x44, 0x53]);
  const view = new DataView(output.buffer); view.setUint16(4, 1, true); view.setUint32(6, decoded.rowCount, true); view.setUint16(10, metadata.length, true);
  let offset = 12;
  for (const payload of payloads) {
    const size = payload.parts.reduce((sum, part) => sum + part.byteLength, 0);
    output[offset] = payload.type; view.setUint32(offset + 1, size, true); offset += 5;
    for (const part of payload.parts) { output.set(part, offset); offset += part.byteLength; }
  }
  return output.buffer;
}
