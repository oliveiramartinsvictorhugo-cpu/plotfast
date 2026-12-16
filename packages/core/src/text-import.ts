import type {
  DatasetColumn,
  DecimalSeparator,
  TextDelimiter,
  TextEncoding,
} from "./model.js";

export const DATASET_CHUNK_BYTES = 256 * 1024;
export const DATASET_CHUNK_FORMAT_VERSION = 1;
const DATASET_MAGIC = [0x50, 0x46, 0x44, 0x53]; // PFDS

export interface TextImportError {
  line: number;
  column: number;
  message: string;
}

export interface PreparedTextImport {
  encoding: TextEncoding;
  delimiter: TextDelimiter;
  columns: DatasetColumn[];
  rowCount: number;
  previewRows: (string | null)[][];
  errors: TextImportError[];
  chunks: ArrayBuffer[];
}

export interface TextImportSettings {
  encoding: "auto" | TextEncoding;
  delimiter: "auto" | TextDelimiter;
  decimalSeparator: DecimalSeparator;
  headerLine: number | null;
  previewLimit?: number;
}

interface ParsedRecord {
  line: number;
  cells: string[];
}

function decode(bytes: Uint8Array, requested: TextImportSettings["encoding"]): { text: string; encoding: TextEncoding } {
  const hasUtf8Bom = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  let encoding: TextEncoding = requested === "auto" ? "utf-8" : requested;
  if (requested === "auto" && !hasUtf8Bom) {
    try { return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), encoding: "utf-8" }; }
    catch { encoding = "latin1"; }
  }
  if (encoding === "latin1") {
    let text = "";
    const block = 16_384;
    for (let offset = 0; offset < bytes.length; offset += block) {
      text += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + block, bytes.length)));
    }
    return { text, encoding };
  }
  const source = hasUtf8Bom ? bytes.subarray(3) : bytes;
  return { text: new TextDecoder("utf-8", { fatal: true }).decode(source), encoding };
}

function parseRecords(text: string, delimiter: TextDelimiter): { records: ParsedRecord[]; errors: TextImportError[] } {
  const records: ParsedRecord[] = [];
  const errors: TextImportError[] = [];
  let cells: string[] = [];
  let cell = "";
  let line = 1;
  let rowLine = 1;
  let quoted = false;
  let closedQuote = false;

  const finishCell = (): void => { cells.push(cell); cell = ""; closedQuote = false; };
  const finishRecord = (): void => {
    finishCell();
    if (!(cells.length === 1 && cells[0] === "")) records.push({ line: rowLine, cells });
    cells = [];
    rowLine = line;
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') { cell += '"'; index += 1; }
        else { quoted = false; closedQuote = true; }
      } else {
        cell += char;
        if (char === "\n") line += 1;
      }
      continue;
    }
    if (char === '"' && cell.length === 0 && !closedQuote) { quoted = true; continue; }
    if (char === delimiter) { finishCell(); continue; }
    if (char === "\r" || char === "\n") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      line += 1;
      finishRecord();
      continue;
    }
    if (closedQuote) {
      errors.push({ line, column: cells.length + 1, message: "Há conteúdo depois do fechamento de aspas." });
      closedQuote = false;
    }
    cell += char;
  }
  if (quoted) errors.push({ line: rowLine, column: cells.length + 1, message: "Campo entre aspas não foi fechado." });
  if (cell.length > 0 || cells.length > 0) finishRecord();
  return { records, errors };
}

function detectDelimiter(text: string): TextDelimiter {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const candidates: TextDelimiter[] = ["\t", ";", ","];
  const score = (delimiter: TextDelimiter): number => {
    let quoted = false;
    let count = 0;
    for (let i = 0; i < firstLine.length; i += 1) {
      if (firstLine[i] === '"') {
        if (quoted && firstLine[i + 1] === '"') i += 1;
        else quoted = !quoted;
      } else if (!quoted && firstLine[i] === delimiter) count += 1;
    }
    return count;
  };
  return candidates.reduce((best, current) => score(current) > score(best) ? current : best, ",");
}

function parseNumber(value: string, decimalSeparator: DecimalSeparator): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  const normalized = decimalSeparator === "," ? trimmed.replace(",", ".") : trimmed;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function encodeBlock(rows: (string | null)[][], columns: DatasetColumn[], decimal: DecimalSeparator): Uint8Array {
  const encoder = new TextEncoder();
  const maskBytes = Math.ceil(rows.length / 8);
  const payloads = columns.map((column, columnIndex) => {
    const values = rows.map((row) => row[columnIndex] ?? null);
    if (column.dataType === "numeric") {
      const mask = new Uint8Array(maskBytes);
      const data = new Uint8Array(rows.length * 8);
      const view = new DataView(data.buffer);
      values.forEach((value, rowIndex) => {
        const number = value === null ? null : parseNumber(value, decimal);
        if (number === null) mask[rowIndex >> 3] = mask[rowIndex >> 3]! | (1 << (rowIndex & 7));
        view.setFloat64(rowIndex * 8, number ?? Number.NaN, true);
      });
      return { type: 0, parts: [mask, data] };
    }
    const mask = new Uint8Array(maskBytes);
    const encoded = values.map((value, rowIndex) => {
      if (value === null) mask[rowIndex >> 3] = mask[rowIndex >> 3]! | (1 << (rowIndex & 7));
      return value === null ? null : encoder.encode(value);
    });
    const lengths = new Uint8Array(rows.length * 4);
    const lengthView = new DataView(lengths.buffer);
    encoded.forEach((value, rowIndex) => lengthView.setUint32(rowIndex * 4, value?.byteLength ?? 0xffff_ffff, true));
    const parts: Uint8Array[] = [mask, lengths];
    for (const value of encoded) if (value !== null) parts.push(value);
    return { type: 1, parts };
  });

  const headerSize = 12;
  const totalSize = payloads.reduce((total, payload) => total + 1 + 4
    + payload.parts.reduce((size, part) => size + part.byteLength, 0), headerSize);
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);
  output.set(DATASET_MAGIC, 0);
  view.setUint16(4, DATASET_CHUNK_FORMAT_VERSION, true);
  view.setUint32(6, rows.length, true);
  view.setUint16(10, columns.length, true);
  let offset = 12;
  payloads.forEach((payload) => {
    const payloadLength = payload.parts.reduce((size, part) => size + part.byteLength, 0);
    output[offset] = payload.type;
    view.setUint32(offset + 1, payloadLength, true);
    offset += 5;
    for (const part of payload.parts) { output.set(part, offset); offset += part.byteLength; }
  });
  return output;
}

function makeChunks(rows: (string | null)[][], columns: DatasetColumn[], decimal: DecimalSeparator): ArrayBuffer[] {
  const chunks: ArrayBuffer[] = [];
  let batch: (string | null)[][] = [];
  let estimate = 12 + columns.length * 5;
  const encoder = new TextEncoder();
  for (const row of rows) {
    const rowEstimate = columns.reduce((sum, column, index) => {
      const value = row[index] ?? null;
      return sum + (column.dataType === "numeric" ? 8 : 4 + (value === null ? 0 : encoder.encode(value).byteLength));
    }, columns.length);
    if (batch.length > 0 && (estimate + rowEstimate > DATASET_CHUNK_BYTES || batch.length >= 8192)) {
      chunks.push(encodeBlock(batch, columns, decimal).slice().buffer as ArrayBuffer);
      batch = [];
      estimate = 12 + columns.length * 5;
    }
    if (rowEstimate + estimate > DATASET_CHUNK_BYTES) throw new Error("Um registro excede o limite de bloco de 256 KiB.");
    batch.push(row);
    estimate += rowEstimate;
  }
  if (batch.length > 0) chunks.push(encodeBlock(batch, columns, decimal).slice().buffer as ArrayBuffer);
  return chunks;
}

export function prepareTextImport(bytes: Uint8Array, settings: TextImportSettings): PreparedTextImport {
  const decoded = decode(bytes, settings.encoding);
  const delimiter = settings.delimiter === "auto" ? detectDelimiter(decoded.text) : settings.delimiter;
  const parsed = parseRecords(decoded.text, delimiter);
  if (parsed.records.length === 0) throw new Error("O arquivo não contém linhas para importar.");

  const headerIndex = settings.headerLine === null ? -1
    : parsed.records.findIndex((record) => record.line === settings.headerLine);
  if (settings.headerLine !== null && headerIndex < 0) {
    parsed.errors.push({ line: settings.headerLine, column: 1, message: "A linha escolhida como cabeçalho não existe." });
  }
  const width = Math.max(...parsed.records.map((record) => record.cells.length));
  const header = headerIndex >= 0 ? parsed.records[headerIndex]!.cells : [];
  const dataRecords = parsed.records.filter((_, index) => index !== headerIndex);
  for (const record of dataRecords) {
    if (record.cells.length !== width) {
      parsed.errors.push({ line: record.line, column: record.cells.length + 1,
        message: `Esperadas ${width} colunas, encontradas ${record.cells.length}.` });
    }
  }
  const rows = dataRecords.map((record) => Array.from({ length: width }, (_, index) => {
    const value = record.cells[index];
    return value === undefined || value.length === 0 ? null : value;
  }));
  const columns = Array.from({ length: width }, (_, index): DatasetColumn => {
    const values = rows.map((row) => row[index]).filter((value): value is string => value !== null);
    const numeric = values.length > 0 && values.every((value) => parseNumber(value, settings.decimalSeparator) !== null);
    const nameLong = (header[index] ?? "").trim() || `Coluna ${index + 1}`;
    return {
      id: `column_${index + 1}`,
      nameShort: `column_${index + 1}`,
      nameLong,
      unit: null,
      comment: null,
      role: "unassigned",
      dataType: numeric ? "numeric" : "text",
      storageIndex: index,
    };
  });
  const chunks = parsed.errors.length === 0 ? makeChunks(rows, columns, settings.decimalSeparator) : [];
  return {
    encoding: decoded.encoding,
    delimiter,
    columns,
    rowCount: rows.length,
    previewRows: rows.slice(0, settings.previewLimit ?? 20),
    errors: parsed.errors,
    chunks,
  };
}
