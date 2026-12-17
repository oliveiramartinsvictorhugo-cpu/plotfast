import { compileFormula, formulaOrder, formulaUnitWarning, FORMULA_NAN_SENTINEL, FORMULA_VERSION, type DatasetColumn, type DatasetCellEdit, type HistoryState, type PlotFastHost, type ProjectHandle } from "@plotfast/core";
import { useEffect, useRef, useState } from "react";
import { FormulaCancelledError, FormulaWorkerClient, type FormulaWorkerInput } from "./formula-worker-client.js";

interface Props {
  host: PlotFastHost;
  handle: ProjectHandle;
  datasetId: string;
  rowCount: number;
  chunkCount: number;
  revision: number;
  columns: DatasetColumn[];
  metadataColumns: DatasetColumn[];
  selected: DatasetColumn;
  readOnly: boolean;
  locate(row: number): { chunk: number; row: number } | null;
  loadChunk(index: number): Promise<void>;
  valueAt(row: number, columnIndex: number): string | null;
  formulaEditValue(row: number, columnId: string): string | null;
  onHistory(history: HistoryState): void;
  onChanged(): Promise<void>;
}

export function FormulaColumnEditor(props: Props): React.JSX.Element {
  const { host, handle, datasetId, rowCount, chunkCount, revision, columns, metadataColumns, selected, readOnly, locate, loadChunk, valueAt, formulaEditValue, onHistory, onChanged } = props;
  const worker = useRef(new FormulaWorkerClient());
  const [expression, setExpression] = useState(selected.formula ?? "");
  const [mode, setMode] = useState<NonNullable<DatasetColumn["formulaMode"]>>(selected.formulaMode ?? "automatic");
  const [outputUnit, setOutputUnit] = useState(selected.unit ?? "");
  const [preview, setPreview] = useState<Float64Array | null>(null);
  const [previewDiagnostics, setPreviewDiagnostics] = useState<string[]>([]);
  const [previewRevision, setPreviewRevision] = useState<number | null>(null);
  const [unitWarning, setUnitWarning] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setExpression(selected.formula ?? ""); setMode(selected.formulaMode ?? "automatic"); setOutputUnit(selected.unit ?? "");
    setPreview(null); setPreviewDiagnostics([]); setError(null); setUnitWarning(null); worker.current.cancel();
  }, [selected.id, selected.formula, selected.formulaMode, selected.unit, revision]);
  useEffect(() => () => worker.current.cancel(), []);

  const buildInputs = async (dependencies: readonly string[]): Promise<Record<string, FormulaWorkerInput>> => {
    await Promise.all(Array.from({ length: chunkCount }, (_, index) => loadChunk(index)));
    const inputs: Record<string, FormulaWorkerInput> = Object.create(null) as Record<string, FormulaWorkerInput>;
    columns.forEach((column, columnIndex) => {
      if (column.dataType !== "numeric" || !dependencies.includes(column.nameShort)) return;
      const values = new Float64Array(rowCount);
        for (let row = 0; row < rowCount; row += 1) { const value = valueAt(row, columnIndex); values[row] = value === null || value === FORMULA_NAN_SENTINEL || value.trim() === "" ? Number.NaN : Number(value); }
      inputs[column.nameShort] = { values, unit: column.unit, revision };
    });
    return inputs;
  };

  const runPreview = async (): Promise<void> => {
    setBusy(true); setError(null); setPreview(null); setPreviewDiagnostics([]); setUnitWarning(null);
    try {
      const compiled = compileFormula(expression);
      const definitions = columns.filter((column) => column.formula).map((column) => ({ id: column.nameShort, expression: column.formula!, unit: column.unit, mode: column.formulaMode ?? "automatic" as const }));
      const current = definitions.filter((definition) => definition.id !== selected.nameShort);
      current.push({ id: selected.nameShort, expression, unit: outputUnit || null, mode });
      formulaOrder(current);
      const units = Object.fromEntries(columns.map((column) => [column.nameShort, column.unit]));
      const warning = formulaUnitWarning(compiled, units, outputUnit || null);
      setUnitWarning(warning);
      const inputs = await buildInputs(compiled.dependencies);
      const result = await worker.current.run(expression, inputs, rowCount, revision);
      setPreview(result.values); setPreviewDiagnostics(result.diagnostics.map((diagnostic) => diagnostic.message)); setPreviewRevision(revision);
    } catch (cause) {
      if (!(cause instanceof FormulaCancelledError)) {
        const detail = cause instanceof Error ? cause.message : String(cause);
        const position = typeof cause === "object" && cause !== null && "position" in cause ? (cause as { position?: unknown }).position : null;
        setError(typeof position === "number" ? `${detail} (posição ${position}).` : detail);
      }
    } finally { setBusy(false); }
  };

  const applyFormula = async (): Promise<void> => {
    if (preview === null || previewRevision !== revision || unitWarning !== null || readOnly) return;
    if (rowCount > 500_000) { setError("A gravação reversível da fórmula está limitada a 500.000 linhas por comando."); return; }
    setBusy(true); setError(null);
    try {
      const edits: DatasetCellEdit[] = [];
      for (let row = 0; row < rowCount; row += 1) {
        const location = locate(row); if (location === null) continue;
        const current = formulaEditValue(row, selected.id);
        const value = preview[row]!;
        edits.push({ chunkIndex: location.chunk, rowIndex: location.row, columnId: selected.id, from: current, to: Number.isFinite(value) ? String(value) : FORMULA_NAN_SENTINEL });
      }
      const next = metadataColumns.map((column) => column.id === selected.id ? { ...column, formula: expression, formulaVersion: FORMULA_VERSION, formulaMode: mode, unit: outputUnit || null, formulaError: previewDiagnostics.join("; ") || null } : column);
      await host.applyCommand(handle, { kind: "SetFormulaColumn", datasetId, fromColumns: metadataColumns, toColumns: next, edits });
      onHistory(await host.historyState(handle)); await onChanged();
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  };

  const sample = preview === null ? "" : [...preview.slice(0, 8)].map((value) => Number.isFinite(value) ? String(Number(value.toPrecision(6))) : "desconhecido").join(" · ");
  return <fieldset className="formula-editor" disabled={readOnly}>
    <legend>Fórmula vetorial ({FORMULA_VERSION})</legend>
    <label>Expressão <input value={expression} onChange={(event) => setExpression(event.target.value)} placeholder="col(A) * 10" /></label>
    <label>Unidade de saída <input value={outputUnit} onChange={(event) => setOutputUnit(event.target.value)} placeholder="unidade" /></label>
    <label>Recálculo <select value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}><option value="automatic">Automático</option><option value="manual">Manual</option><option value="locked">Travado</option></select></label>
    <div><button type="button" disabled={busy || selected.dataType !== "numeric" || expression.trim().length === 0} onClick={() => void runPreview()}>{busy ? "Calculando…" : "Pré-visualizar"}</button>
      <button type="button" disabled={busy || preview === null || previewRevision !== revision || unitWarning !== null} onClick={() => void applyFormula()}>Aplicar fórmula</button></div>
    {unitWarning && <p role="status" className="formula-warning">{unitWarning}</p>}
    {preview && <p className="formula-preview">Prévia (8 valores): {sample}</p>}
    {previewDiagnostics.map((diagnostic) => <p key={diagnostic} role="status" className="formula-warning">{diagnostic}</p>)}
    {error && <p role="alert" className="dataset-error">{error}</p>}
  </fieldset>;
}
