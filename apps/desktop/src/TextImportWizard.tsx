import { prepareTextImport, DATASET_CHUNK_BYTES, type TextImportSettings } from "@plotfast/core";
import type { PlotFastHost, ProjectHandle } from "@plotfast/core";
import { useEffect, useMemo, useState } from "react";

const initialSettings: TextImportSettings = {
  encoding: "auto", delimiter: "auto", decimalSeparator: ".", headerLine: 1, previewLimit: 12,
};

export function TextImportWizard({ host, handle, readOnly, onImported }: {
  host: PlotFastHost;
  handle: ProjectHandle | null;
  readOnly: boolean;
  onImported: () => Promise<void>;
}): React.JSX.Element {
  const [file, setFile] = useState<File | null>(null);
  const [settings, setSettings] = useState(initialSettings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  useEffect(() => {
    let current = true;
    if (file === null) { setFileBytes(null); return; }
    void file.arrayBuffer().then((buffer) => { if (current) setFileBytes(new Uint8Array(buffer)); });
    return () => { current = false; };
  }, [file]);
  const previewState = useMemo(() => {
    if (fileBytes === null) return { preview: null, error: null };
    try { return { preview: prepareTextImport(fileBytes, settings), error: null }; }
    catch (cause) { return { preview: null, error: cause instanceof Error ? cause.message : String(cause) }; }
  }, [fileBytes, revision, settings]);
  const preview = previewState.preview;

  async function importFile(): Promise<void> {
    if (file === null || preview === null || handle === null || readOnly || preview.errors.length > 0) return;
    setBusy(true); setError(null);
    const sessionId = crypto.randomUUID();
    try {
      const raw = fileBytes!.buffer.slice(fileBytes!.byteOffset, fileBytes!.byteOffset + fileBytes!.byteLength) as ArrayBuffer;
      const prepared = prepareTextImport(fileBytes!, settings);
      const rawSizes: number[] = [];
      for (let offset = 0; offset < raw.byteLength; offset += DATASET_CHUNK_BYTES) rawSizes.push(Math.min(DATASET_CHUNK_BYTES, raw.byteLength - offset));
      const command = {
        kind: "ImportTextDataset" as const,
        sessionId,
        rawFileId: crypto.randomUUID(),
        datasetId: crypto.randomUUID(),
        measurementId: crypto.randomUUID(),
        sourceName: file.name || "clipboard.txt",
        sha256: `sha256:${Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", raw))).map((byte) => byte.toString(16).padStart(2, "0")).join("")}`,
        sizeBytes: raw.byteLength,
        options: { encoding: prepared.encoding, delimiter: prepared.delimiter, decimalSeparator: settings.decimalSeparator, headerLine: settings.headerLine },
        columns: prepared.columns,
        nRows: prepared.rowCount,
        nChunks: prepared.chunks.length,
      };
      await host.beginTextImport(handle, { command, chunkSizes: prepared.chunks.map((chunk) => chunk.byteLength) });
      let offset = 0;
      for (let index = 0; index < rawSizes.length; index += 1) {
        const bytes = raw.slice(offset, offset + rawSizes[index]!);
        await host.writeImportChunk(handle, sessionId, "raw", 0, offset, bytes);
        offset += rawSizes[index]!;
      }
      offset = 0;
      for (let index = 0; index < prepared.chunks.length; index += 1) {
        const bytes = prepared.chunks[index]!;
        await host.writeImportChunk(handle, sessionId, "dataset", index, offset, bytes);
        offset += bytes.byteLength;
      }
      await host.applyCommand(handle, command);
      setFile(null);
      await onImported();
    } catch (cause) {
      await host.abortTextImport(handle, sessionId).catch(() => undefined);
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally { setBusy(false); }
  }

  return <section className="text-import-wizard" aria-labelledby="text-import-title">
    <h2 id="text-import-title">Importar CSV, TSV ou TXT</h2>
    <p>O arquivo bruto e seus bytes originais serão preservados no projeto.</p>
    <label>Arquivo de texto<input type="file" accept=".csv,.tsv,.txt,text/plain,text/csv" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setRevision((v) => v + 1); }} /></label>
    <div className="import-drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault(); const dropped = event.dataTransfer.files[0]; if (dropped !== undefined) setFile(dropped);
    }}>Arraste um arquivo aqui ou cole texto abaixo.</div>
    <label>Colar CSV, TSV ou TXT<textarea rows={4} onChange={(event) => {
      if (event.target.value.length > 0) setFile(new File([event.target.value], "clipboard.txt", { type: "text/plain" }));
      else setFile(null);
    }} placeholder="Cole os dados tabulares…" /></label>
    <div className="import-options">
      <label>Codificação<select value={settings.encoding} onChange={(e) => setSettings({ ...settings, encoding: e.target.value as TextImportSettings["encoding"] })}><option value="auto">Automática (BOM/UTF-8)</option><option value="utf-8">UTF-8</option><option value="latin1">Latin-1</option></select></label>
      <label>Delimitador<select value={settings.delimiter} onChange={(e) => setSettings({ ...settings, delimiter: e.target.value as TextImportSettings["delimiter"] })}><option value="auto">Automático</option><option value=",">Vírgula</option><option value=";">Ponto e vírgula</option><option value="	">Tabulação</option></select></label>
      <label>Decimal<select value={settings.decimalSeparator} onChange={(e) => setSettings({ ...settings, decimalSeparator: e.target.value as TextImportSettings["decimalSeparator"] })}><option value=".">Ponto</option><option value=",">Vírgula</option></select></label>
      <label className="import-header"><input type="checkbox" checked={settings.headerLine !== null} onChange={(e) => setSettings({ ...settings, headerLine: e.target.checked ? 1 : null })} /> Primeira linha contém cabeçalho</label>
    </div>
    {preview !== null && <>
      <p>{preview.rowCount} linhas · {preview.columns.length} colunas · {preview.encoding} · {preview.delimiter === "\t" ? "tab" : preview.delimiter}</p>
      {preview.errors.length > 0 && <ul className="import-errors" role="alert">{preview.errors.map((item, index) => <li key={index}>Linha {item.line}, coluna {item.column}: {item.message}</li>)}</ul>}
      <div className="import-preview"><table><thead><tr>{preview.columns.map((column) => <th key={column.id}>{column.nameLong}</th>)}</tr></thead><tbody>{preview.previewRows.map((row, index) => <tr key={index}>{row.map((cell, col) => <td key={col}>{cell ?? "—"}</td>)}</tr>)}</tbody></table></div>
    </>}
    {previewState.error !== null && <p role="alert" className="error">{previewState.error}</p>}
    {error !== null && <p role="alert" className="error">{error}</p>}
    <button type="button" disabled={busy || file === null || handle === null || readOnly || preview === null || preview.errors.length > 0} onClick={() => void importFile()}>{busy ? "Importando…" : "Importar para o projeto"}</button>
    {readOnly && <p>Este projeto está somente leitura.</p>}
    <span className="visually-hidden">Revisão de prévia {revision}</span>
  </section>;
}
