import type { ImportChunkStream } from "./model.js";

const MAGIC = [0x50, 0x46, 0x49, 0x43]; // PFIC
const FIXED_HEADER_BYTES = 21;

export interface DecodedImportChunkPayload {
  handle: string;
  sessionId: string;
  stream: ImportChunkStream;
  chunkIndex: number;
  offset: number;
  bytes: ArrayBuffer;
}

/** Frames upload metadata and bytes into one raw application/octet-stream IPC body. */
export function encodeImportChunkPayload(
  handle: string,
  sessionId: string,
  stream: ImportChunkStream,
  chunkIndex: number,
  offset: number,
  bytes: ArrayBuffer,
): Uint8Array {
  const encoder = new TextEncoder();
  const handleBytes = encoder.encode(handle);
  const sessionBytes = encoder.encode(sessionId);
  if (handleBytes.byteLength > 0xffff || sessionBytes.byteLength > 0xffff) throw new Error("ID de importação muito longo.");
  if (!Number.isSafeInteger(chunkIndex) || chunkIndex < 0 || chunkIndex > 0xffff_ffff) throw new Error("Índice de bloco inválido.");
  if (!Number.isSafeInteger(offset) || offset < 0) throw new Error("Offset de bloco inválido.");
  const payload = new Uint8Array(FIXED_HEADER_BYTES + handleBytes.length + sessionBytes.length + bytes.byteLength);
  const view = new DataView(payload.buffer);
  payload.set(MAGIC, 0);
  payload[4] = stream === "raw" ? 0 : 1;
  view.setUint16(5, handleBytes.byteLength, true);
  view.setUint16(7, sessionBytes.byteLength, true);
  view.setUint32(9, chunkIndex, true);
  view.setBigUint64(13, BigInt(offset), true);
  let cursor = FIXED_HEADER_BYTES;
  payload.set(handleBytes, cursor);
  cursor += handleBytes.length;
  payload.set(sessionBytes, cursor);
  cursor += sessionBytes.length;
  payload.set(new Uint8Array(bytes), cursor);
  return payload;
}

export function decodeImportChunkPayload(payload: Uint8Array): DecodedImportChunkPayload {
  if (payload.byteLength < FIXED_HEADER_BYTES || MAGIC.some((byte, index) => payload[index] !== byte)) {
    throw new Error("Cabeçalho de importação inválido.");
  }
  const view = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const stream = payload[4] === 0 ? "raw" : payload[4] === 1 ? "dataset" : null;
  if (stream === null) throw new Error("Canal de importação inválido.");
  const handleLength = view.getUint16(5, true);
  const sessionLength = view.getUint16(7, true);
  const dataStart = FIXED_HEADER_BYTES + handleLength + sessionLength;
  if (dataStart > payload.byteLength) throw new Error("Payload de importação truncado.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const handle = decoder.decode(payload.subarray(FIXED_HEADER_BYTES, FIXED_HEADER_BYTES + handleLength));
  const sessionId = decoder.decode(payload.subarray(FIXED_HEADER_BYTES + handleLength, dataStart));
  return {
    handle,
    sessionId,
    stream,
    chunkIndex: view.getUint32(9, true),
    offset: Number(view.getBigUint64(13, true)),
    bytes: payload.slice(dataStart).buffer,
  };
}
