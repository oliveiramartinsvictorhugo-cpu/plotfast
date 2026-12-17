import { DataEditor, GridCellKind, type GridCell, type GridColumn, type GridSelection, type Item, type Rectangle } from "@glideapps/glide-data-grid";
import { createManualDataset, decodeDatasetChunk, describeValues, FORMULA_NAN_SENTINEL, type DatasetCellEdit, type DatasetColumn, type DescriptiveStatistics, type HistoryState, type MeasurementNode, type PlotFastHost, type ProjectHandle } from "@plotfast/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FormulaColumnEditor } from "./FormulaColumnEditor.js";
import { Icon } from "./Icons.js";

interface Props {
  host: PlotFastHost;
  handle: ProjectHandle | null;
  readOnly: boolean;
  measurements: MeasurementNode[];
  preferredDatasetId: string | null;
  onHistory: (history: HistoryState) => void;
  onChanged: () => Promise<void>;
}

const ROLE_OPTIONS: { value: DatasetColumn["role"]; label: string }[] = [
  { value: "unassigned", label: "Sem designação" }, { value: "x", label: "X" }, { value: "y", label: "Y" },
  { value: "xError", label: "Erro de X" }, { value: "yError", label: "Erro de Y" }, { value: "z", label: "Z" },
  { value: "label", label: "Rótulo" }, { value: "group", label: "Grupo" }, { value: "ignore", label: "Ignorar" },
];

export function DatasetTable({ host, handle, readOnly, measurements, preferredDatasetId, onHistory, onChanged }: Props): React.JSX.Element {
  const datasets = measurements.filter((measurement) => measurement.datasetId && measurement.columns?.length);
  const datasetIdsKey = datasets.map((item) => item.datasetId).join("\u0000");
  const [datasetId, setDatasetId] = useState<string>(datasets[0]?.datasetId ?? "");
  const dataset = datasets.find((item) => item.datasetId === datasetId) ?? datasets[0];
  const storageColumns = dataset?.columns ?? [];
  const rowMetadata = storageColumns.find((column) => column.rowOrder || column.hiddenRows) ?? storageColumns[0];
  const columns = storageColumns.filter((column) => !column.hidden);
  const [rowCounts, setRowCounts] = useState<number[]>([]);
  const [visibleRows, setVisibleRows] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [sortColumn, setSortColumn] = useState<number | null>(null);
  const [sortDirection, setSortDirection] = useState<1 | -1>(1);
  const [page, setPage] = useState(0);
  const [maskRow, setMaskRow] = useState(0);
  const [freezeColumns, setFreezeColumns] = useState(0);
  const [widthOverrides, setWidthOverrides] = useState<Record<string, number>>({});
  const [fallback, setFallback] = useState(false);
  const [selectedColumn, setSelectedColumn] = useState(0);
  const [headerDraft, setHeaderDraft] = useState({ nameShort: "", unit: "", comment: "" });
  const [error, setError] = useState<string | null>(null);
  const [statistics, setStatistics] = useState<DescriptiveStatistics | null>(null);
  const [percentile, setPercentile] = useState("50");
  const [statisticsBusy, setStatisticsBusy] = useState(false);
  const [gridSelection, setGridSelection] = useState<GridSelection | undefined>();
  const [revision, setRevision] = useState(0);
  const chunks = useRef(new Map<number, ReturnType<typeof decodeDatasetChunk>>());
  const pending = useRef(new Map<number, Promise<void>>());
  const edits = useRef(new Map<string, string | null>());
  const loaded = handle !== null && dataset !== undefined;
  const prefixRows = useMemo(() => rowCounts.reduce<number[]>((prefix, count) => [...prefix, (prefix.at(-1) ?? 0) + count], [0]), [rowCounts]);
  const allRows = prefixRows.at(-1) ?? dataset?.nRows ?? 0;

  useEffect(() => {
    if (preferredDatasetId !== null && datasets.some((item) => item.datasetId === preferredDatasetId)) {
      setDatasetId(preferredDatasetId);
    }
  }, [datasetIdsKey, preferredDatasetId]);

  useEffect(() => {
    if (!loaded || handle === null || dataset?.datasetId === null || dataset?.datasetId === undefined) return;
    let cancelled = false;
    chunks.current.clear(); pending.current.clear(); edits.current.clear(); setRowCounts([]); setVisibleRows([]); setError(null); setPage(0);
    void Promise.all([
      host.datasetChunkRowCounts(handle, dataset.datasetId),
      host.datasetCellEdits(handle, dataset.datasetId),
    ]).then(([counts, storedEdits]) => {
      if (cancelled) return;
      if (counts.reduce((sum, count) => sum + count, 0) !== dataset.nRows) throw new Error("Contagem de linhas dos blocos não confere com o dataset.");
      setRowCounts(counts);
      for (const edit of storedEdits) edits.current.set(cellKey(edit.chunkIndex, edit.rowIndex, edit.columnId), edit.to);
      const natural = Array.from({ length: dataset.nRows ?? 0 }, (_, index) => index);
      const order = rowMetadata?.rowOrder;
      const validOrder = order?.length === natural.length && new Set(order).size === natural.length && order.every((row) => Number.isInteger(row) && row >= 0 && row < natural.length);
      const hiddenRows = new Set(rowMetadata?.hiddenRows ?? []);
      setVisibleRows((validOrder ? order : natural).filter((row) => !hiddenRows.has(row)));
      setRevision((value) => value + 1);
    }).catch((cause: unknown) => { if (!cancelled) setError(message(cause)); });
    return () => { cancelled = true; };
  }, [host, handle, dataset?.datasetId, dataset?.nRows, dataset?.datasetRevision, dataset?.columns, loaded]);

  const loadChunk = useCallback(async (chunkIndex: number): Promise<void> => {
    if (chunks.current.has(chunkIndex) || pending.current.has(chunkIndex) || handle === null || dataset?.datasetId === null || dataset?.datasetId === undefined) return pending.current.get(chunkIndex);
    const promise = host.readChunk(handle, dataset.datasetId, chunkIndex).then((buffer) => {
      const decoded = decodeDatasetChunk(buffer, storageColumns);
      chunks.current.set(chunkIndex, { rowCount: decoded.rowCount, columns: columns.map((column) => decoded.columns[storageColumns.findIndex((item) => item.id === column.id)]!) });
      pending.current.delete(chunkIndex); setRevision((value) => value + 1);
    }).catch((cause: unknown) => { pending.current.delete(chunkIndex); setError(message(cause)); });
    pending.current.set(chunkIndex, promise); return promise;
  }, [columns, storageColumns, dataset?.datasetId, handle, host]);

  const locate = useCallback((datasetRow: number): { chunk: number; row: number } | null => {
    let low = 0, high = rowCounts.length - 1;
    while (low <= high) { const middle = (low + high) >> 1; if (datasetRow < prefixRows[middle]!) high = middle - 1; else if (datasetRow >= prefixRows[middle + 1]!) low = middle + 1; else return { chunk: middle, row: datasetRow - prefixRows[middle]! }; }
    return null;
  }, [prefixRows, rowCounts.length]);

  const valueAt = useCallback((row: number, columnIndex: number): string | null => {
    const location = locate(row); if (location === null) return null;
    const column = columns[columnIndex]; if (column === undefined) return null;
    const key = cellKey(location.chunk, location.row, column.id);
    if (edits.current.has(key)) { const edit = edits.current.get(key) ?? null; return edit === FORMULA_NAN_SENTINEL ? null : edit; }
    return chunks.current.get(location.chunk)?.columns[columnIndex]?.[location.row] ?? null;
  }, [columns, locate, revision]);
  const formulaEditValue = useCallback((row: number, columnId: string): string | null => {
    const location = locate(row); return location === null ? null : edits.current.get(cellKey(location.chunk, location.row, columnId)) ?? null;
  }, [locate, revision]);

  const getCellContent = useCallback(([columnIndex, visibleIndex]: Item): GridCell => {
    const row = visibleRows[visibleIndex];
    if (row === undefined || columns[columnIndex] === undefined) return { kind: GridCellKind.Loading, allowOverlay: false };
    const location = locate(row); if (location === null) return { kind: GridCellKind.Loading, allowOverlay: false };
    if (!chunks.current.has(location.chunk)) { void loadChunk(location.chunk); return { kind: GridCellKind.Loading, allowOverlay: false }; }
    return { kind: GridCellKind.Text, data: valueAt(row, columnIndex) ?? "", displayData: valueAt(row, columnIndex) ?? "", allowOverlay: true };
  }, [columns, loadChunk, locate, valueAt, visibleRows]);

  const gridColumns = useMemo<GridColumn[]>(() => columns.map((column) => ({
    id: column.id,
    title: column.unit ? `${column.nameShort} · ${column.unit}` : column.nameShort,
    width: widthOverrides[column.id] ?? column.width ?? 150,
    hasMenu: true,
    menu: () => setSelectedColumn(columns.findIndex((item) => item.id === column.id)),
  })), [columns, widthOverrides]);

  const commitEdits = useCallback(async (proposals: readonly { row: number; column: number; value: string | null }[]): Promise<void> => {
    if (handle === null || dataset?.datasetId === null || dataset?.datasetId === undefined || readOnly) return;
    const batch: DatasetCellEdit[] = [];
    for (const proposal of proposals) {
      const location = locate(proposal.row); const column = columns[proposal.column];
      if (location === null || column === undefined) continue;
      await loadChunk(location.chunk);
      const from = valueAt(proposal.row, proposal.column);
      const to = proposal.value;
      if (from === to) continue;
      if (column.dataType === "numeric" && to !== null && to.trim() !== "" && !Number.isFinite(Number(to))) throw new Error(`Valor numérico inválido em ${column.nameShort}, linha ${proposal.row + 1}.`);
      batch.push({ chunkIndex: location.chunk, rowIndex: location.row, columnId: column.id, from: edits.current.get(cellKey(location.chunk, location.row, column.id)) ?? null, to });
    }
    if (batch.length === 0) return;
    await host.applyCommand(handle, { kind: "EditDatasetCells", datasetId: dataset.datasetId, edits: batch });
    setStatistics(null);
    for (const edit of batch) { const key = cellKey(edit.chunkIndex, edit.rowIndex, edit.columnId); if (edit.to === null) edits.current.delete(key); else edits.current.set(key, edit.to); }
    onHistory(await host.historyState(handle)); await onChanged(); setRevision((value) => value + 1);
  }, [columns, dataset?.datasetId, handle, host, loadChunk, locate, onChanged, onHistory, readOnly, valueAt]);

  const onSearch = async (query: string): Promise<void> => {
    setSearch(query); const needle = query.trim().toLocaleLowerCase();
    if (needle.length > 0) await Promise.all(rowCounts.map((_, index) => loadChunk(index)));
    const order = rowMetadata?.rowOrder ?? Array.from({ length: allRows }, (_, index) => index);
    const hiddenRows = new Set(rowMetadata?.hiddenRows ?? []);
    setVisibleRows(order.filter((row) => !hiddenRows.has(row) && (needle.length === 0 || columns.some((_, col) => (valueAt(row, col) ?? "").toLocaleLowerCase().includes(needle)))));
  };
  const sortedRows = useMemo(() => {
    if (sortColumn === null) return visibleRows;
    return [...visibleRows].sort((a, b) => (valueAt(a, sortColumn) ?? "").localeCompare(valueAt(b, sortColumn) ?? "", undefined, { numeric: true }) * sortDirection);
  }, [sortColumn, sortDirection, valueAt, visibleRows]);
  const cellsForSelection = useCallback((selection: Rectangle) => async (): Promise<readonly (readonly GridCell[])[]> => {
    const targetRows = sortedRows.slice(selection.y, selection.y + selection.height);
    const chunkIds = new Set(targetRows.map((row) => locate(row)?.chunk).filter((value): value is number => value !== undefined));
    await Promise.all([...chunkIds].map(loadChunk));
    return targetRows.map((row) => Array.from({ length: selection.width }, (_, offset) => {
      const value = valueAt(row, selection.x + offset) ?? "";
      return { kind: GridCellKind.Text, data: value, displayData: value, allowOverlay: false };
    }));
  }, [loadChunk, locate, sortedRows, valueAt]);
  const applyColumn = async (patch: Partial<DatasetColumn>): Promise<void> => {
    if (handle === null || dataset?.datasetId === null || dataset?.datasetId === undefined || readOnly) return;
    const next = storageColumns.map((column) => column.id === columns[selectedColumn]?.id ? { ...column, ...patch } : column);
    try {
      await host.applyCommand(handle, { kind: "SetDatasetColumns", datasetId: dataset.datasetId, from: storageColumns, to: next });
      setStatistics(null);
      onHistory(await host.historyState(handle)); await onChanged();
    } catch (cause) { setError(message(cause)); }
  };

  const updateStructure = async (to: DatasetColumn[]): Promise<void> => {
    if (!handle || !dataset?.datasetId || readOnly) return;
    try { await host.applyCommand(handle, { kind: "SetDatasetColumns", datasetId: dataset.datasetId, from: storageColumns, to }); onHistory(await host.historyState(handle)); await onChanged(); }
    catch (cause) { setError(message(cause)); }
  };
  const addColumn = (): void => {
    const nextIndex = storageColumns.length + 1;
    const column: DatasetColumn = { id: crypto.randomUUID(), nameShort: `C${nextIndex}`, nameLong: `Coluna ${nextIndex}`, unit: null, comment: null, role: "unassigned", dataType: "numeric", virtual: true, storageIndex: -nextIndex };
    void updateStructure([...storageColumns, column]);
  };
  const removeColumn = (): void => {
    if (!selected || columns.length <= 1) return;
    void updateStructure(storageColumns.map((column) => column.id === selected.id ? { ...column, hidden: true } : column));
    setSelectedColumn(0);
  };
  const moveRow = (offset: -1 | 1): void => {
    const chosen = sortedRows[gridSelection?.current?.cell[1] ?? -1] ?? maskRow;
    const order = rowMetadata?.rowOrder ?? Array.from({ length: allRows }, (_, index) => index);
    const index = order.indexOf(chosen), target = index + offset;
    if (index < 0 || target < 0 || target >= order.length || !rowMetadata) return;
    const next = [...order]; [next[index], next[target]] = [next[target]!, next[index]!];
    setSortColumn(null);
    void updateStructure(storageColumns.map((column) => column.id === rowMetadata.id ? { ...column, rowOrder: next } : column));
  };
  const removeRow = (): void => {
    const chosen = sortedRows[gridSelection?.current?.cell[1] ?? -1] ?? maskRow;
    if (!rowMetadata || chosen < 0 || chosen >= allRows) return;
    const hiddenRows = [...new Set([...(rowMetadata.hiddenRows ?? []), chosen])];
    void updateStructure(storageColumns.map((column) => column.id === rowMetadata.id ? { ...column, hiddenRows } : column));
  };

  const selected = columns[selectedColumn];
  const selectedRange = gridSelection?.current?.range;
  const selectionStatsActive = selectedRange?.height !== undefined && selectedRange.height > 1 && selectedRange.width === 1;
  useEffect(() => { setStatistics(null); }, [dataset?.datasetId, selected?.id]);
  const calculateStatistics = async (): Promise<void> => {
    if (selected?.dataType !== "numeric") return;
    setStatisticsBusy(true);
    try {
      const p = Number(percentile);
      if (!Number.isFinite(p) || p < 0 || p > 100) throw new Error("Informe um percentil entre 0 e 100.");
      await Promise.all(rowCounts.map((_, index) => loadChunk(index)));
      const range = gridSelection?.current?.range;
      const selectedVisibleRows = range?.height !== undefined && range.height > 1 && range.width === 1
        ? sortedRows.slice(range.y, range.y + range.height)
        : null;
      const populationRows = selectedVisibleRows ?? visibleRows;
      const values: (string | null)[] = [], included: boolean[] = [];
      for (const row of populationRows) {
        values.push(formulaEditValue(row, selected.id) === FORMULA_NAN_SENTINEL ? FORMULA_NAN_SENTINEL : valueAt(row, selectedColumn));
        const location = locate(row);
        included.push(location === null || edits.current.get(cellKey(location.chunk, location.row, "__included__")) !== "false");
      }
      setStatistics(describeValues(values, { included, errors: values.map((value) => value === FORMULA_NAN_SENTINEL), percentile: p }));
    } catch (cause) { setError(message(cause)); }
    finally { setStatisticsBusy(false); }
  };
  useEffect(() => setHeaderDraft({ nameShort: selected?.nameShort ?? "", unit: selected?.unit ?? "", comment: selected?.comment ?? "" }), [selected?.id, selected?.nameShort, selected?.unit, selected?.comment]);
  useEffect(() => {
    if (!fallback || rowCounts.length === 0) return;
    for (const row of sortedRows.slice(page * 100, (page + 1) * 100)) { const location = locate(row); if (location !== null) void loadChunk(location.chunk); }
  }, [fallback, loadChunk, locate, page, rowCounts.length, sortedRows]);
  return <section className="dataset-table" aria-label="Tabela de dados">
    <header className="dataset-table-toolbar">
      <button type="button" className="table-icon-action" aria-label="Nova tabela" title="Nova tabela: cria 100 linhas vazias e duas colunas numéricas para digitação manual." disabled={!handle || readOnly} onClick={() => { if (!handle) return; void createManualDataset(host, handle).then(async (id) => { await onChanged(); setDatasetId(id); onHistory(await host.historyState(handle)); }).catch((cause: unknown) => setError(message(cause))); }}><Icon name="plus" /></button>
      <button type="button" className="table-icon-action" aria-label="Adicionar coluna" title="Adicionar coluna: cria uma coluna numérica vazia; exemplo: C3 para cálculos ou dados colados." disabled={!loaded || readOnly} onClick={addColumn}><Icon name="plus" /></button>
      <button type="button" className="table-icon-action" aria-label="Excluir coluna" title="Excluir coluna: oculta a coluna selecionada sem apagar dados brutos; use Desfazer para restaurar." disabled={!loaded || readOnly || columns.length <= 1} onClick={removeColumn}><Icon name="trash" /></button>
      <button type="button" className="table-icon-action" aria-label="Mover linha para cima" title="Mover linha para cima: altera a ordem visual da linha selecionada; exemplo: linha 4 antes da linha 3." disabled={!loaded || readOnly} onClick={() => moveRow(-1)}><Icon name="up" /></button>
      <button type="button" className="table-icon-action" aria-label="Mover linha para baixo" title="Mover linha para baixo: altera a ordem visual da linha selecionada; exemplo: linha 3 depois da linha 4." disabled={!loaded || readOnly} onClick={() => moveRow(1)}><Icon name="down" /></button>
      <button type="button" className="table-icon-action" aria-label="Excluir linha" title="Excluir linha: oculta a linha selecionada sem alterar o arquivo bruto; use Desfazer para restaurar." disabled={!loaded || readOnly} onClick={removeRow}><Icon name="trash" /></button>
      <label>Dataset <select value={dataset?.datasetId ?? ""} onChange={(event) => setDatasetId(event.target.value)}>
        {datasets.map((item) => <option key={item.datasetId} value={item.datasetId!}>{item.id} · {item.nRows} linhas</option>)}
      </select></label>
      <label>Buscar <input value={search} onChange={(event) => { void onSearch(event.target.value).catch((cause: unknown) => setError(message(cause))); }} placeholder="Buscar nas células" /></label>
      <button type="button" className="table-icon-action" aria-label="Ordenar coluna" title="Ordenar coluna: alterna a ordem dos valores da coluna selecionada; exemplo: A crescente ou decrescente." onClick={() => { void Promise.all(rowCounts.map((_, index) => loadChunk(index))).then(() => { setSortDirection((direction) => direction === 1 ? -1 : 1); setSortColumn(selectedColumn); }); }}><Icon name="sort" /></button>
      <button type="button" className="table-icon-action" aria-label="Congelar primeira coluna" title="Congelar primeira coluna: mantém A visível ao rolar horizontalmente." aria-pressed={freezeColumns > 0} onClick={() => setFreezeColumns((value) => value === 0 ? 1 : 0)}><Icon name="pin" /></button>
      <label>Linha (1–{allRows}) <input type="number" min={1} max={Math.max(1, allRows)} value={maskRow + 1} onChange={(event) => setMaskRow(Math.max(0, Number(event.target.value) - 1))} /></label>
      <button type="button" className="table-icon-action" aria-label="Alternar inclusão da linha" title="Alternar inclusão da linha: exclui ou inclui a linha indicada nos cálculos, sem apagar os dados; exemplo: linha 3." disabled={!loaded || readOnly || maskRow >= allRows} onClick={() => { const location = locate(maskRow); if (location === null || !handle || !dataset?.datasetId) return; const key = cellKey(location.chunk, location.row, "__included__"); const current = edits.current.get(key) ?? null; const to = current === "false" ? "true" : "false"; void host.applyCommand(handle, { kind: "EditDatasetCells", datasetId: dataset.datasetId, edits: [{ chunkIndex: location.chunk, rowIndex: location.row, columnId: "__included__", from: current, to }] }).then(async () => { edits.current.set(key, to); setStatistics(null); onHistory(await host.historyState(handle)); await onChanged(); setRevision((value) => value + 1); }).catch((cause: unknown) => setError(message(cause))); }}><Icon name="eye" /></button>
      <button type="button" className="table-icon-action" aria-label="Tabela acessível" title="Tabela acessível: alterna para uma página HTML de 100 linhas compatível com leitores de tela." aria-pressed={fallback} onClick={() => setFallback((value) => !value)}><Icon name="table" /></button>
    </header>
    {selected && <div className="dataset-column-editor" aria-label="Cabeçalho da coluna selecionada">
      <label>Nome curto <input value={headerDraft.nameShort} disabled={readOnly} onChange={(event) => setHeaderDraft((value) => ({ ...value, nameShort: event.target.value }))} onBlur={() => { if (headerDraft.nameShort.trim()) void applyColumn({ nameShort: headerDraft.nameShort }); }} /></label>
      <label>Unidade <input value={headerDraft.unit} disabled={readOnly} onChange={(event) => setHeaderDraft((value) => ({ ...value, unit: event.target.value }))} onBlur={() => void applyColumn({ unit: headerDraft.unit || null })} /></label>
      <label>Comentário <input value={headerDraft.comment} disabled={readOnly} onChange={(event) => setHeaderDraft((value) => ({ ...value, comment: event.target.value }))} onBlur={() => void applyColumn({ comment: headerDraft.comment || null })} /></label>
      <label>Designação <select value={selected.role} disabled={readOnly} onChange={(event) => void applyColumn({ role: event.target.value as DatasetColumn["role"] })}>{ROLE_OPTIONS.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}</select></label>
      <span className="dataset-column-comment">{selected.nameLong || selected.nameShort}{selected.comment ? ` — ${selected.comment}` : ""}</span>
    </div>}
    {selected && loaded && handle && dataset?.datasetId && <FormulaColumnEditor host={host} handle={handle} datasetId={dataset.datasetId}
      rowCount={allRows} chunkCount={rowCounts.length} revision={dataset.datasetRevision ?? 0} columns={columns} metadataColumns={storageColumns} selected={selected} readOnly={readOnly}
      locate={locate} loadChunk={loadChunk} valueAt={valueAt} formulaEditValue={formulaEditValue} onHistory={onHistory} onChanged={async () => { setStatistics(null); await onChanged(); }} />}
    {selected?.dataType === "numeric" && loaded && <section className="dataset-statistics" aria-label={`Estatística descritiva da coluna ${selected.nameShort}`}>
      <div className="dataset-statistics-header"><h3>Estatística descritiva · {selected.nameShort}{selected.unit ? ` (${selected.unit})` : ""}</h3>
        <label>Percentil <input aria-label="Percentil" type="number" min={0} max={100} step="any" value={percentile} onChange={(event) => setPercentile(event.target.value)} /></label>
        <button type="button" disabled={statisticsBusy || rowCounts.length === 0} onClick={() => { void calculateStatistics(); }}>{statisticsBusy ? "Calculando…" : statistics === null ? "Calcular" : "Atualizar"}</button>
      </div>
      <p className="dataset-statistics-method">População: {selectionStatsActive ? "linhas da seleção atual na coluna" : "todos os pontos da coluna selecionada"}, considerando apenas pontos incluídos. Média, dispersão e quantis usam valores finitos. Variância amostral (n − 1); erro padrão = s/√n. Quartis e percentil: {statistics?.quantileMethod ?? "Hyndman–Fan tipo 7 (interpolação linear)"}.</p>
      {statistics && <><p className="dataset-statistics-counts">n usado: {statistics.nUsed} · incluídos: {statistics.includedCount} · vazios ignorados: {statistics.emptyCount} · erros ignorados: {statistics.errorCount} · excluídos pela máscara: {statistics.excludedCount}</p>
        <dl className="dataset-statistics-grid">
          <Statistic label="Soma" value={statistics.sum} unit={selected.unit} reason={statistics.undefinedReasons.sum} />
          <Statistic label="Média" value={statistics.mean} unit={selected.unit} reason={statistics.undefinedReasons.mean} />
          <Statistic label="Mediana" value={statistics.median} unit={selected.unit} reason={statistics.undefinedReasons.median} />
          <Statistic label="Desvio padrão amostral" value={statistics.standardDeviation} unit={selected.unit} reason={statistics.undefinedReasons.standardDeviation} />
          <Statistic label="Variância amostral" value={statistics.variance} unit={selected.unit ? `${selected.unit}²` : null} reason={statistics.undefinedReasons.variance} />
          <Statistic label="Erro padrão da média" value={statistics.standardError} unit={selected.unit} reason={statistics.undefinedReasons.standardError} />
          <Statistic label="Mínimo" value={statistics.min} unit={selected.unit} reason={statistics.undefinedReasons.min} />
          <Statistic label="Máximo" value={statistics.max} unit={selected.unit} reason={statistics.undefinedReasons.max} />
          <Statistic label="Q1" value={statistics.q1} unit={selected.unit} reason={statistics.undefinedReasons.q1} />
          <Statistic label="Q3" value={statistics.q3} unit={selected.unit} reason={statistics.undefinedReasons.q3} />
          <Statistic label={`Percentil ${statistics.percentileInput}`} value={statistics.percentile} unit={selected.unit} reason={statistics.undefinedReasons.percentile} />
        </dl></>}
    </section>}
    {!loaded ? <div className="empty-workspace-panel"><h2>Tabela</h2><p>Importe um arquivo tabular em Início para ver os dados aqui.</p></div> : error ? <p className="dataset-error" role="alert">{error}</p> : fallback ? <AccessiblePage rows={sortedRows} page={page} columns={columns} valueAt={valueAt} /> : <div className="dataset-grid" aria-label="Grade de dados virtualizada">
      <DataEditor columns={gridColumns} rows={sortedRows.length} getCellContent={getCellContent} getCellsForSelection={cellsForSelection} freezeColumns={freezeColumns} rowMarkers="both" rowSelect="multi" gridSelection={gridSelection}
        onCellEdited={(cell, value) => { if (value.kind === GridCellKind.Text) void commitEdits([{ row: sortedRows[cell[1]]!, column: cell[0], value: value.data }]).catch((cause: unknown) => setError(message(cause))); }}
        onPaste={(target, values) => { const batch = values.flatMap((row, rowOffset) => row.map((value, colOffset) => ({ row: sortedRows[target[1] + rowOffset], column: target[0] + colOffset, value })).filter((item) => item.row !== undefined && columns[item.column] !== undefined)); void commitEdits(batch).catch((cause: unknown) => setError(message(cause))); return false; }}
        onColumnResize={(column, width) => setWidthOverrides((current) => ({ ...current, [column.id ?? ""]: width }))}
        onColumnResizeEnd={(_column, width, index) => { if (index >= 0 && columns[index]) void updateStructure(storageColumns.map((item) => item.id === columns[index]!.id ? { ...item, width } : item)); }}
        onColumnMoved={(from, to) => { const next = [...columns]; const [moved] = next.splice(from, 1); if (moved !== undefined) { next.splice(to, 0, moved); void updateStructure([...next, ...storageColumns.filter((column) => column.hidden)]); setSelectedColumn(to); } }}
        onHeaderClicked={(column) => setSelectedColumn(column)} onHeaderContextMenu={(column) => setSelectedColumn(column)} onGridSelectionChange={(selection) => { setGridSelection(selection); setStatistics(null); if (selection.current) setSelectedColumn(selection.current.cell[0]); }} />
    </div>}
    {fallback && <footer className="dataset-pagination"><button type="button" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Anterior</button><span>Página {page + 1} / {Math.max(1, Math.ceil(sortedRows.length / 100))}</span><button type="button" disabled={(page + 1) * 100 >= sortedRows.length} onClick={() => setPage((value) => value + 1)}>Próxima</button></footer>}
    {error && !fallback && <p className="dataset-error" role="alert">{error}</p>}
  </section>;
}

function AccessiblePage({ rows, page, columns, valueAt }: { rows: number[]; page: number; columns: DatasetColumn[]; valueAt: (row: number, column: number) => string | null }): React.JSX.Element {
  return <div className="dataset-html-scroll"><table className="dataset-html-table"><caption>Dados tabulares, linhas {(page * 100) + 1}–{Math.min((page + 1) * 100, rows.length)}</caption><thead><tr>{columns.map((column) => <th key={column.id} scope="col">{column.nameShort}{column.unit ? ` (${column.unit})` : ""}<small>{column.comment ?? column.nameLong}</small></th>)}</tr></thead><tbody>{rows.slice(page * 100, (page + 1) * 100).map((row) => <tr key={row}>{columns.map((column, index) => <td key={column.id}>{valueAt(row, index) ?? ""}</td>)}</tr>)}</tbody></table></div>;
}

function Statistic({ label, value, unit, reason }: { label: string; value: number | null; unit: string | null; reason?: string }): React.JSX.Element {
  return <div><dt>{label}</dt><dd>{value === null ? <span title={reason}>indefinido{reason ? ` — ${reason}` : ""}</span> : <>{formatStatistic(value)}{unit ? ` ${unit}` : ""}</>}</dd></div>;
}

function formatStatistic(value: number): string { return new Intl.NumberFormat("pt-BR", { maximumSignificantDigits: 8 }).format(value); }

function cellKey(chunk: number, row: number, column: string): string { return `${chunk}:${row}:${column}`; }
function message(cause: unknown): string { return cause instanceof Error ? cause.message : String(cause); }
