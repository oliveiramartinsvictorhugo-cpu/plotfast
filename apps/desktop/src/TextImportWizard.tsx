import { prepareTextImport, DATASET_CHUNK_BYTES, type TextImportSettings } from "@plotfast/core";
import type { LocalTextImportFile, PlotFastHost, ProjectHandle } from "@plotfast/core";
import { pastedTextFile, readBrowserTextFile } from "@plotfast/ui";
import { useCallback, useMemo, useRef, useState } from "react";

const initialSettings: TextImportSettings = {
  encoding: "auto", delimiter: "auto", decimalSeparator: ".", headerLine: 1, previewLimit: 12,
};

export function TextImportWizard({ host, handle, readOnly, onImported, onImportError }: {
  host: PlotFastHost;
  handle: ProjectHandle | null;
  readOnly: boolean;
  onImported: (datasetId: string) => Promise<void>;
  onImportError: (error: string | null) => void;
}): React.JSX.Element {
  const [file, setFile] = useState<LocalTextImportFile | null>(null);
  const [settings, setSettings] = useState(initialSettings);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pastedText, setPastedText] = useState("");
  const browserInput = useRef<HTMLInputElement>(null);
  const reportError = useCallback((message: string | null): void => {
    setError(message);
    onImportError(message);
  }, [onImportError]);
  const previewState = useMemo(() => {
    if (file === null) return { preview: null, error: null };
    try { return { preview: prepareTextImport(file.bytes, settings), error: null }; }
    catch (cause) { return { preview: null, error: cause instanceof Error ? cause.message : String(cause) }; }
  }, [file, settings]);
  const preview = previewState.preview;

  async function chooseFile(): Promise<void> {
    reportError(null);
    if (!host.nativeFileDialog) {
      browserInput.current?.click();
      return;
    }
    setReading(true);
    try {
      const selected = await host.chooseTextImportFile();
      if (selected !== null) { setFile(selected); setPastedText(""); }
    } catch (cause) {
      reportError(cause instanceof Error ? cause.message : String(cause));
    } finally { setReading(false); }
  }

  async function selectBrowserFile(selected: File | undefined): Promise<void> {
    if (selected === undefined) return;
    setReading(true);
    reportError(null);
    try {
      setFile({ ...await readBrowserTextFile(selected), path: null });
      setPastedText("");
    } catch (cause) {
      reportError(cause instanceof Error ? cause.message : String(cause));
    } finally { setReading(false); }
  }

  async function importFile(): Promise<void> {
    if (file === null || preview === null || handle === null || readOnly || preview.errors.length > 0) return;
    setBusy(true); reportError(null);
    const sessionId = crypto.randomUUID();
    const datasetId = crypto.randomUUID();
    let committed = false;
    try {
      const raw = file.bytes.buffer.slice(file.bytes.byteOffset, file.bytes.byteOffset + file.bytes.byteLength) as ArrayBuffer;
      const prepared = prepareTextImport(file.bytes, settings);
      const rawSizes: number[] = [];
      for (let offset = 0; offset < raw.byteLength; offset += DATASET_CHUNK_BYTES) rawSizes.push(Math.min(DATASET_CHUNK_BYTES, raw.byteLength - offset));
      const command = {
        kind: "ImportTextDataset" as const,
        sessionId,
        rawFileId: crypto.randomUUID(),
        datasetId,
        measurementId: crypto.randomUUID(),
        sourceName: file.name,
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
      committed = true;
      setFile(null);
      setPastedText("");
      await onImported(datasetId);
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      if (!committed) {
        await host.abortTextImport(handle, sessionId).catch(() => undefined);
        reportError(detail);
      } else {
        reportError(`Dataset gravado, mas a tabela/gráfico não foram atualizados: ${detail}`);
      }
    } finally { setBusy(false); }
  }

  return <section className="text-import-wizard" aria-labelledby="text-import-title"
    onDragOver={(event) => { if (Array.from(event.dataTransfer.types).includes("Files")) event.preventDefault(); }}
    onDrop={(event) => {
      const dropped = event.dataTransfer.files[0];
      if (dropped !== undefined) {
        event.preventDefault();
        void selectBrowserFile(dropped);
      }
    }}>
    <div className="import-drop"><span className="import-drop-icon" aria-hidden="true">⇧</span><h2 id="text-import-title">Solte aqui os arquivos do equipamento</h2><p>Um arquivo CSV, TSV ou TXT</p>
    <div className="import-file-actions">
      <button type="button" disabled={reading || busy} onClick={() => void chooseFile()}>
        {reading ? "Lendo arquivo…" : "Escolher arquivos"}
      </button>
      <button type="button" onClick={() => void navigator.clipboard.readText().then((text) => { setPastedText(text); setFile(text.length > 0 ? { ...pastedTextFile(text), path: null } : null); }).catch((cause: unknown) => reportError(cause instanceof Error ? cause.message : String(cause)))}>Colar da área de transferência</button>
      {!host.nativeFileDialog && <input ref={browserInput} type="file" accept=".csv,.tsv,.txt,text/plain,text/csv"
        aria-label="Arquivo de texto" onChange={(event) => void selectBrowserFile(event.currentTarget.files?.[0])} />}
      {file !== null && <span className="import-file-name">{file.name}</span>}
    </div>
    </div>
    <div className="manual-paste-card"><h3>Colar dados manualmente</h3><label>CSV, TSV ou TXT<textarea rows={4} value={pastedText} onChange={(event) => {
      const text = event.target.value;
      setPastedText(text);
      setFile(text.length > 0 ? { ...pastedTextFile(text), path: null } : null);
    }} placeholder="Cole os dados tabulares…" /></label>
    <div className="import-options">
      <label>Codificação<select value={settings.encoding} onChange={(e) => setSettings({ ...settings, encoding: e.target.value as TextImportSettings["encoding"] })}><option value="auto">Automática (BOM/UTF-8)</option><option value="utf-8">UTF-8</option><option value="latin1">Latin-1</option></select></label>
      <label>Delimitador<select value={settings.delimiter} onChange={(e) => setSettings({ ...settings, delimiter: e.target.value as TextImportSettings["delimiter"] })}><option value="auto">Automático</option><option value=",">Vírgula</option><option value=";">Ponto e vírgula</option><option value="	">Tabulação</option></select></label>
      <label>Decimal<select value={settings.decimalSeparator} onChange={(e) => setSettings({ ...settings, decimalSeparator: e.target.value as TextImportSettings["decimalSeparator"] })}><option value=".">Ponto</option><option value=",">Vírgula</option></select></label>
      <label className="import-header"><input type="checkbox" checked={settings.headerLine !== null} onChange={(e) => setSettings({ ...settings, headerLine: e.target.checked ? 1 : null })} /> Primeira linha contém cabeçalho</label>
    </div></div>
    {preview !== null && <>
      <p>{preview.rowCount} linhas · {preview.columns.length} colunas · {preview.encoding} · {preview.delimiter === "\t" ? "tab" : preview.delimiter}</p>
      {preview.errors.length > 0 && <ul className="import-errors" role="alert">{preview.errors.map((item, index) => <li key={index}>Linha {item.line}, coluna {item.column}: {item.message}</li>)}</ul>}
      <div className="import-preview"><table><thead><tr>{preview.columns.map((column) => <th key={column.id}>{column.nameLong}</th>)}</tr></thead><tbody>{preview.previewRows.map((row, index) => <tr key={index}>{row.map((cell, col) => <td key={col}>{cell ?? "—"}</td>)}</tr>)}</tbody></table></div>
    </>}
    {previewState.error !== null && <p role="alert" className="error">{previewState.error}</p>}
    {error !== null && <p role="alert" className="error">Falha na importação: {error}</p>}
    {handle === null && <p>Abra um projeto para habilitar a importação dos dados.</p>}
    <button type="button" disabled={busy || reading || file === null || handle === null || readOnly || preview === null || preview.errors.length > 0} onClick={() => void importFile()}>{busy ? "Importando…" : "Importar para o projeto"}</button>
    {readOnly && <p>Este projeto está somente leitura.</p>}
    <span className="visually-hidden">{file === null ? "Nenhum arquivo selecionado" : `Arquivo selecionado: ${file.name}`}</span>
  </section>;
}
