import type { MeasurementNode, PlotFastHost, ProjectHandle, HistoryState } from "@plotfast/core";
import { getFitModel, type FitExecutionResult, type FitModelId, type FitParameterRequest, type FitWeights } from "@plotfast/fit";
import { useMemo, useState } from "react";
import { DesktopFigureAdapter } from "./figure-adapter.js";
import { FitExecutor } from "./fit-executor.js";

export function AnalysisPanel({ host, handle, measurements, adapter, readOnly, onHistory }: {
  host: PlotFastHost; handle: ProjectHandle | null; measurements: MeasurementNode[];
  adapter: DesktopFigureAdapter | null; readOnly: boolean; onHistory: (state: HistoryState) => void;
}): React.JSX.Element {
  const datasets = measurements.filter((item) => item.datasetId && item.columns?.some((column) => column.role === "x") && item.columns?.some((column) => column.role === "y"));
  const [datasetId, setDatasetId] = useState(datasets[0]?.datasetId ?? "");
  const dataset = datasets.find((item) => item.datasetId === datasetId) ?? datasets[0];
  const [modelId, setModelId] = useState<FitModelId>("linear");
  const [weights, setWeights] = useState<FitWeights>("none");
  const [params, setParams] = useState<FitParameterRequest[]>([]);
  const [execution, setExecution] = useState<FitExecutionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [controller, setController] = useState<AbortController | null>(null);
  const executor = useMemo(() => new FitExecutor(host), [host]);
  const model = getFitModel(modelId);
  const columns = dataset?.columns ?? [];
  const xColumn = columns.find((column) => column.role === "x");
  const yColumn = columns.find((column) => column.role === "y");
  const sigmaColumn = columns.find((column) => column.role === "yError");
  const parameterDraft = useMemo(() => {
    if (params.length === model.parameters.length && params.every((parameter, index) => parameter.name === model.parameters[index]?.name)) return params;
    return model.parameters.map((parameter) => ({ name: parameter.name, value: parameter.name === "slope" ? 1 : parameter.name === "sigma" || parameter.name === "tau" ? 1 : 0, fixed: false }));
  }, [model, params]);

  async function run(): Promise<void> {
    if (!handle || !dataset?.datasetId || !xColumn || !yColumn) return;
    const abort = new AbortController(); setController(abort); setBusy(true); setPhase("Lendo blocos e máscara…"); setError(null); setExecution(null);
    try {
      const block = await executor.loadBlock(handle, dataset, weights, abort.signal);
      let startingParams = parameterDraft;
      if (params.length === 0) {
        const eligible = Array.from(block.x, (value, index) => ({ x: value, y: block.y[index]! })).filter((_point, index) => block.include[index] === 1);
        if (eligible.length === 0) throw new Error("Não há pontos incluídos com X/Y válidos para ajustar.");
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const point of eligible) { minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x); minY = Math.min(minY, point.y); maxY = Math.max(maxY, point.y); }
        const peak = eligible.reduce((best, point) => point.y > best.y ? point : best, eligible[0]!);
        const guesses: Record<string, number> = { intercept: minY, slope: maxX > minX ? (maxY - minY) / (maxX - minX) : 1,
          baseline: minY, amplitude: maxY - minY, center: peak.x, sigma: Math.max((maxX - minX) / 10, Number.EPSILON),
          offset: minY, tau: Math.max((maxX - minX) / 3, Number.EPSILON) };
        startingParams = model.parameters.map((parameter) => ({ name: parameter.name, value: guesses[parameter.name] ?? 0, fixed: false }));
        setParams(startingParams);
      }
      const request = executor.prepare(block, modelId, weights, startingParams);
      setPhase("Executando no motor numérico…");
      const result = await executor.execute(request, { signal: abort.signal, onProgress: (fraction) => { if (fraction >= 1) setPhase("Finalizando resultado…"); } });
      setExecution(result);
    } catch (cause) { setError(abort.signal.aborted ? null : cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); setController(null); setPhase(""); }
  }

  async function apply(): Promise<void> {
    if (!execution || !dataset?.datasetId || !adapter || !handle) return;
    try { await adapter.applyFitResult(dataset.datasetId, execution, { model: modelId, weights, ...(weights === "sigma" && sigmaColumn ? { sigmaColumn: sigmaColumn.id } : {}) }); onHistory(await host.historyState(handle)); setError(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
  }

  return <section className="analysis-fit-panel" aria-label="Análise e ajuste">
    <header><span className="eyebrow">AJUSTE DE CURVA</span><h2>Análise / Ajuste</h2></header>
    {!handle ? <p>Abra um projeto para ajustar um dataset.</p> : datasets.length === 0 ? <p>Designe as colunas X e Y na Tabela para habilitar o ajuste.</p> : <>
      <label>Dataset<select value={dataset?.datasetId ?? ""} onChange={(event) => { setDatasetId(event.target.value); setExecution(null); }}>
        {datasets.map((item) => <option key={item.datasetId} value={item.datasetId!}>{item.id}</option>)}
      </select></label>
      <label>Modelo<select value={modelId} onChange={(event) => { setModelId(event.target.value as FitModelId); setParams([]); setExecution(null); }}>
        {(["linear", "gaussian", "exponential"] as const).map((id) => <option key={id} value={id}>{id} · v1.0.0</option>)}
      </select></label>
      <label>Ponderação<select value={weights} onChange={(event) => setWeights(event.target.value as FitWeights)}>
        <option value="none">Sem pesos</option><option value="common-scale">Escala comum estimada</option>
        {sigmaColumn && <option value="sigma">Sigma: {sigmaColumn.nameShort}</option>}
      </select></label>
      <p className="fit-equation">{model.equation}</p>
      <div className="fit-parameters"><h3>Parâmetros iniciais</h3>{parameterDraft.map((parameter, index) => <fieldset key={parameter.name}>
        <legend>{parameter.name}</legend>
        <label>Valor<input type="number" step="any" value={parameter.value} onChange={(event) => { const next = [...parameterDraft]; next[index] = { ...parameter, value: Number(event.target.value) }; setParams(next); }} /></label>
        <label>Limite inferior<input aria-label={`${parameter.name} limite inferior`} type="number" step="any" onChange={(event) => { const next = [...parameterDraft]; next[index] = { ...parameter, ...(event.target.value === "" ? {} : { lower: Number(event.target.value) }) }; setParams(next); }} /></label>
        <label>Limite superior<input aria-label={`${parameter.name} limite superior`} type="number" step="any" onChange={(event) => { const next = [...parameterDraft]; next[index] = { ...parameter, ...(event.target.value === "" ? {} : { upper: Number(event.target.value) }) }; setParams(next); }} /></label>
        <label><input type="checkbox" checked={parameter.fixed ?? false} onChange={(event) => { const next = [...parameterDraft]; next[index] = { ...parameter, fixed: event.target.checked }; setParams(next); }} />Fixo</label>
      </fieldset>)}</div>
      <div className="fit-actions"><button type="button" disabled={busy || readOnly || !xColumn || !yColumn} onClick={() => void run()}>{busy ? "Ajustando…" : "Executar ajuste"}</button>
        {busy && <button type="button" onClick={() => controller?.abort()}>Cancelar</button>}
        {execution && <button type="button" disabled={readOnly || !adapter} onClick={() => void apply()}>Adicionar curva e registrar</button>}</div>
      {busy && <p role="status"><progress aria-label="Ajuste em execução" /> {phase}</p>}
      {execution && <section className="fit-result" aria-live="polite"><h3>Resultado transitório · {execution.result.status}</h3><p>Motor: {execution.result.engine.name} · RSS: {execution.result.rss?.toPrecision(6) ?? "desconhecido"} · Cost: {execution.result.cost?.toPrecision(6) ?? "desconhecido"}</p>
        <p>Iterações: {execution.result.diagnostics.iterations ?? "desconhecidas"} · Posto: {execution.result.diagnostics.rank ?? "desconhecido"} · Condição: {execution.result.diagnostics.condition?.toPrecision(5) ?? "desconhecida"} · GL: {execution.result.diagnostics.dof ?? "desconhecidos"}</p>
        <dl>{execution.result.params.map((parameter) => <div key={parameter.name}><dt>{parameter.name}</dt><dd>{parameter.value.toPrecision(7)}{parameter.se ? ` ± ${parameter.se.toPrecision(4)}` : " · incerteza desconhecida"}</dd></div>)}</dl>
        {execution.result.warnings.map((warning, index) => <p key={`${warning.code}-${index}`} role="status">Aviso: {warning.message}</p>)}
      </section>}
    </>}
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}
