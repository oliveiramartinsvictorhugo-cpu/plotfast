/** A local text file normalized for the import wizard without JSON conversion. */
export interface TextFilePayload {
  name: string;
  bytes: Uint8Array;
}

export async function readBrowserTextFile(file: {
  name: string;
  arrayBuffer(): Promise<ArrayBuffer>;
}): Promise<TextFilePayload> {
  return { name: file.name || "clipboard.txt", bytes: new Uint8Array(await file.arrayBuffer()) };
}

export function pastedTextFile(text: string): TextFilePayload {
  return { name: "clipboard.txt", bytes: new TextEncoder().encode(text) };
}
