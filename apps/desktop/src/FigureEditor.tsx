import { INITIAL_FIGURE_TOOLS, type FigureToolId, type SeriesSpec } from "@plotfast/figures";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { DesktopFigureAdapter } from "./figure-adapter.js";
import { Icon, type IconName } from "./Icons.js";
import type { HistoryState } from "@plotfast/core";
import { PLOT_FAMILY_GUIDE } from "@plotfast/ui";
import {
  DEFAULT_HOTBAR_PREFERENCES,
  readHotbarPreferences,
  writeHotbarPreferences,
  type HotbarPreferences,
  type PreferenceStorage,
} from "./hotbar-preferences.js";

const actionable = new Set<FigureToolId>(["pointer", "text", "arrow", "line", "rectangle", "axis-break"]);

function preferenceStorage(): PreferenceStorage {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined };
  }
}

export function FigureEditor({ adapter, onHistoryChange }: {
  adapter: DesktopFigureAdapter;
  onHistoryChange?: (history: HistoryState) => void;
}): React.JSX.Element {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; x: number; y: number; element: SVGElement; transform: string | null } | null>(null);
  const breakDragRef = useRef<{ x: number; y: number } | null>(null);
  const originalPreferencesRef = useRef<HotbarPreferences | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [viewport, setViewport] = useState({ width: 820, height: 500, devicePixelRatio: 1 });
  const [snapshot, setSnapshot] = useState(adapter.controller.snapshot());
  const [preferences, setPreferences] = useState<HotbarPreferences>(() => readHotbarPreferences(preferenceStorage()));
  const [activeTool, setActiveTool] = useState<FigureToolId>("pointer");
  const [customizing, setCustomizing] = useState(false);
  const [showMoreTools, setShowMoreTools] = useState(false);
  const [showBreaks, setShowBreaks] = useState(true);
  const [breakHelpOpen, setBreakHelpOpen] = useState(false);
  const [breakDraft, setBreakDraft] = useState<{ axisId: string; from: number; to: number; x: number; y: number; width: number; height: number } | null>(null);
  const [breakPending, setBreakPending] = useState(false);
  const [familyPreview, setFamilyPreview] = useState<SeriesSpec["kind"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportPreview, setExportPreview] = useState<string | null>(null);
  const [exportPreviewFormat, setExportPreviewFormat] = useState<"PNG" | "SVG">("PNG");
  const [history, setHistory] = useState({ canUndo: false, canRedo: false });
  const scene = useMemo(() => adapter.buildScene(viewport, showBreaks), [adapter, viewport, snapshot.spec, showBreaks]);
  const overlay = useMemo(() => adapter.renderOverlay(scene), [adapter, scene]);
  const selectedObject = snapshot.spec.objects.find((object) => object.id === snapshot.selectedObjectId);

  useEffect(() => adapter.controller.subscribe(setSnapshot), [adapter]);
  useEffect(() => { void refreshHistory().catch(() => undefined); }, [adapter]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = (): void => {
      const bounds = stage.getBoundingClientRect();
      if (bounds.width > 0 && bounds.height > 0) {
        setViewport({ width: bounds.width, height: bounds.height, devicePixelRatio: window.devicePixelRatio || 1 });
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (canvasRef.current) adapter.draw(canvasRef.current, scene);
  }, [adapter, scene]);

  useEffect(() => () => {
    if (exportPreview !== null) URL.revokeObjectURL(exportPreview);
  }, [exportPreview]);

  async function refreshHistory(): Promise<void> {
    const state = await adapter.historyState();
    setHistory({ canUndo: state.canUndo, canRedo: state.canRedo });
    onHistoryChange?.(state);
  }

  async function invokeTool(id: FigureToolId): Promise<void> {
    setActiveTool(id);
    setError(null);
    try {
      if (id === "pointer") adapter.controller.selectObject(null);
      else if (id === "text") await adapter.controller.addText();
      else if (id === "arrow") await adapter.addArrow();
      else if (id === "line") await adapter.addLine();
      else if (id === "rectangle") await adapter.addRectangle();
      else if (id === "axis-break") { setShowBreaks(true); setBreakHelpOpen(true); setBreakDraft(null); }
      await refreshHistory();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  async function runHistory(direction: "undo" | "redo"): Promise<void> {
    setError(null);
    try {
      if (direction === "undo") await adapter.controller.undo();
      else await adapter.controller.redo();
      await refreshHistory();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  async function exportFigure(): Promise<void> {
    setError(null);
    try {
      const bytes = await adapter.exportPng(scene);
      if (exportPreview !== null) URL.revokeObjectURL(exportPreview);
      const ownedBytes = new Uint8Array(bytes.byteLength);
      ownedBytes.set(bytes);
      setExportPreview(URL.createObjectURL(new Blob([ownedBytes.buffer], { type: "image/png" })));
      setExportPreviewFormat("PNG");
      await adapter.saveExportFile("png", ownedBytes);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  async function exportSvg(): Promise<void> {
    setError(null);
    try {
      const bytes = new TextEncoder().encode(adapter.renderExportSvg(scene));
      if (exportPreview !== null) URL.revokeObjectURL(exportPreview);
      setExportPreview(URL.createObjectURL(new Blob([bytes.slice().buffer], { type: "image/svg+xml" })));
      setExportPreviewFormat("SVG");
      await adapter.saveExportFile("svg", bytes);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
  }

  function updatePreferences(update: Partial<HotbarPreferences>): void {
    const next = { ...preferences, ...update };
    if (next.toolIds.length === 0) next.toolIds = preferences.toolIds;
    setPreferences(next);
    try { writeHotbarPreferences(window.localStorage, next); } catch { /* Preferences remain in the current view. */ }
  }

  function reorderTool(id: FigureToolId, offset: -1 | 1): void {
    const index = preferences.toolIds.indexOf(id), nextIndex = index + offset;
    if (index < 0 || nextIndex < 0 || nextIndex >= preferences.toolIds.length) return;
    const toolIds = [...preferences.toolIds];
    [toolIds[index], toolIds[nextIndex]] = [toolIds[nextIndex]!, toolIds[index]!];
    updatePreferences({ toolIds });
  }

  function openCustomizer(): void { originalPreferencesRef.current = preferences; setCustomizing(true); }
  function cancelCustomizer(): void {
    if (originalPreferencesRef.current) {
      setPreferences(originalPreferencesRef.current);
      try { writeHotbarPreferences(preferenceStorage(), originalPreferencesRef.current); } catch { /* Current view remains usable. */ }
    }
    setCustomizing(false);
  }

  function updateBreakDrag(event: React.PointerEvent<HTMLDivElement>, pending: boolean): void {
    const start = breakDragRef.current;
    const panel = scene.panels[0];
    if (!start || !panel) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const sx = Math.max(panel.plot.x, Math.min(panel.plot.x + panel.plot.width, start.x - bounds.left));
    const sy = Math.max(panel.plot.y, Math.min(panel.plot.y + panel.plot.height, start.y - bounds.top));
    const ex = Math.max(panel.plot.x, Math.min(panel.plot.x + panel.plot.width, event.clientX - bounds.left));
    const ey = Math.max(panel.plot.y, Math.min(panel.plot.y + panel.plot.height, event.clientY - bounds.top));
    const vertical = Math.abs(ey - sy) >= Math.abs(ex - sx);
    const axis = vertical ? panel.yAxis : panel.xAxis;
    const a = vertical ? 1 - (sy - panel.plot.y) / panel.plot.height : (sx - panel.plot.x) / panel.plot.width;
    const b = vertical ? 1 - (ey - panel.plot.y) / panel.plot.height : (ex - panel.plot.x) / panel.plot.width;
    const from = axis.domain[0] + Math.min(a, b) * (axis.domain[1] - axis.domain[0]);
    const to = axis.domain[0] + Math.max(a, b) * (axis.domain[1] - axis.domain[0]);
    if (Math.abs(to - from) < (axis.domain[1] - axis.domain[0]) * .002) return;
    setBreakDraft({ axisId: axis.id, from: Number(from.toPrecision(6)), to: Number(to.toPrecision(6)), x: vertical ? panel.plot.x : Math.min(sx, ex), y: vertical ? Math.min(sy, ey) : panel.plot.y, width: vertical ? panel.plot.width : Math.abs(ex - sx), height: vertical ? Math.abs(ey - sy) : panel.plot.height });
    setBreakPending(pending);
  }

  async function confirmBreak(): Promise<void> {
    if (!breakDraft || !(breakDraft.from < breakDraft.to)) { setError("A faixa da quebra precisa ter De menor que Até."); return; }
    try {
      await adapter.controller.setAxisBreak(breakDraft.axisId, { from: breakDraft.from, to: breakDraft.to, gap: .035, position: "auto", mark: "zigzag" });
      await refreshHistory();
      setBreakDraft(null); setBreakPending(false); setActiveTool("pointer"); setBreakHelpOpen(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
  }

  async function editSelectedObject(changes: Readonly<Record<string, string | number | boolean>>): Promise<void> {
    if (snapshot.selectedObjectId === null) return;
    try { await adapter.controller.updateObject(snapshot.selectedObjectId, changes); await refreshHistory(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
  }

  function onStageKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape" && breakDraft) { setBreakDraft(null); setBreakPending(false); breakDragRef.current = null; return; }
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(".axis-break[role='button']") && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      void invokeTool("axis-break");
      return;
    }
    const normalized = event.key.toLowerCase();
    const numericIndex = "1234567890".indexOf(event.key);
    const numericTool = numericIndex >= 0 ? preferences.toolIds[numericIndex] : undefined;
    const shortcutTool = INITIAL_FIGURE_TOOLS.find((tool) => (preferences.shortcuts[tool.id] ?? tool.shortcut).toLowerCase() === normalized)?.id;
    const tool = numericTool ?? shortcutTool;
    if (tool && preferences.toolIds.includes(tool)) {
      event.preventDefault();
      void invokeTool(tool);
    }
  }

  function selectObjectFromEvent(event: React.MouseEvent<HTMLDivElement>): void {
    const target = event.target instanceof Element ? event.target.closest<SVGElement>("[id*='--object--']") : null;
    const objectId = target?.id.split("--object--").at(-1) ?? null;
    adapter.controller.selectObject(objectId);
  }

  function startObjectDrag(event: React.PointerEvent<HTMLDivElement>): void {
    if (event.button !== 0) return;
    if (activeTool === "axis-break") {
      const panel = scene.panels[0];
      const bounds = event.currentTarget.getBoundingClientRect();
      const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
      if (panel && x >= panel.plot.x && x <= panel.plot.x + panel.plot.width && y >= panel.plot.y && y <= panel.plot.y + panel.plot.height) {
        breakDragRef.current = { x: event.clientX, y: event.clientY };
        setBreakPending(false);
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      return;
    }
    const element = event.target instanceof Element ? event.target.closest<SVGElement>("[id*='--object--']") : null;
    if (!element) return;
    const id = element.id.split("--object--").at(-1);
    if (!id || !snapshot.spec.objects.some((object) => object.id === id)) return;
    adapter.controller.selectObject(id);
    dragRef.current = { id, x: event.clientX, y: event.clientY, element, transform: element.getAttribute("transform") };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveObjectDrag(event: React.PointerEvent<HTMLDivElement>): void {
    if (breakDragRef.current) { updateBreakDrag(event, false); return; }
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    drag.element.setAttribute("transform", `${drag.transform ?? ""} translate(${dx} ${dy})`);
  }

  function endObjectDrag(event: React.PointerEvent<HTMLDivElement>): void {
    if (breakDragRef.current) {
      if (event.type === "pointercancel") { setBreakDraft(null); setBreakPending(false); }
      else updateBreakDrag(event, true);
      breakDragRef.current = null;
      return;
    }
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    if (drag.transform === null) drag.element.removeAttribute("transform");
    else drag.element.setAttribute("transform", drag.transform);
    if (event.type === "pointercancel") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - drag.x) / bounds.width, dy = (event.clientY - drag.y) / bounds.height;
    if (Math.abs(dx) + Math.abs(dy) < 0.001) return;
    const object = snapshot.spec.objects.find((entry) => entry.id === drag.id);
    if (!object) return;
    const changes: Record<string, number> = {};
    if ("x1" in object) {
      Object.assign(changes, { x1: object.x1 + dx, y1: object.y1 + dy, x2: object.x2 + dx, y2: object.y2 + dy });
    } else {
      Object.assign(changes, { x: object.x + dx, y: object.y + dy });
    }
    void adapter.controller.updateObject(drag.id, changes).then(refreshHistory).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)));
  }

  return (
    <section className="figure-editor" aria-label="Editor de figura sintética">
      <header className="figure-toolbar">
        <div className="history-tools" aria-label="Histórico da figura">
          <button type="button" onClick={() => void runHistory("undo")} disabled={!history.canUndo} aria-label="Desfazer">↶</button>
          <button type="button" onClick={() => void runHistory("redo")} disabled={!history.canRedo} aria-label="Refazer">↷</button>
          <button type="button" onClick={() => void exportFigure()}>Exportar PNG</button>
          <button type="button" onClick={() => void exportSvg()}>Exportar SVG</button>
          <button type="button" onClick={openCustomizer} aria-expanded={customizing}>Personalizar barra</button>
          <button type="button" aria-pressed={showBreaks} onClick={() => setShowBreaks((value) => !value)}>Sem quebra</button>
          <button type="button" aria-pressed={preferences.showHotbar} onClick={() => updatePreferences({ showHotbar: !preferences.showHotbar })}>{preferences.showHotbar ? "Ocultar barra" : "Mostrar barra"}</button>
          {snapshot.spec.panels[0]?.series[0] && <label>Família <select value={snapshot.spec.panels[0].series[0].kind} onMouseEnter={() => setFamilyPreview(snapshot.spec.panels[0]!.series[0]!.kind)} onFocus={() => setFamilyPreview(snapshot.spec.panels[0]!.series[0]!.kind)} onChange={(event) => { const kind = event.target.value as SeriesSpec["kind"]; setFamilyPreview(kind); void adapter.controller.setSeriesKind(snapshot.spec.panels[0]!.series[0]!.id, kind).then(refreshHistory).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause))); }}>
            <optgroup label="Linha e dispersão"><option value="line">Linha</option><option value="scatter">Dispersão</option></optgroup>
            <optgroup label="Degraus e área"><option value="step">Degraus</option><option value="area">Área</option></optgroup>
            <optgroup label="Barras"><option value="bar">Barras</option></optgroup>
            <optgroup label="Barras de erro"><option value="errorBars">Barras de erro</option></optgroup>
            <optgroup label="Histogramas"><option value="histogram">Histograma 1D</option><option value="histogram2d">Histograma 2D</option></optgroup>
            <optgroup label="Distribuição"><option value="box">Box</option><option value="violin">Violino</option></optgroup>
            <optgroup label="Imagem e superfície"><option value="heatmap">Mapa de calor</option><option value="contour">Contorno</option><option value="image">Imagem</option></optgroup>
            <optgroup label="Diagnóstico"><option value="qq">Q–Q</option><option value="residual">Resíduos</option></optgroup>
          </select></label>}
        </div>
      </header>
      {familyPreview && <div className="family-preview" role="status"><svg width="72" height="44" viewBox="0 0 64 40" aria-hidden="true"><path d={PLOT_FAMILY_GUIDE[familyPreview].path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg><div><strong>{PLOT_FAMILY_GUIDE[familyPreview].label}</strong><p>{PLOT_FAMILY_GUIDE[familyPreview].description}</p></div><button type="button" aria-label="Fechar prévia" onClick={() => setFamilyPreview(null)}>×</button></div>}
      {breakHelpOpen && activeTool === "axis-break" && <div className="axis-break-help" role="status"><div><strong>Como criar a quebra de eixo</strong><button type="button" aria-label="Fechar guia" onClick={() => setBreakHelpOpen(false)}>×</button></div><ol><li>Arraste uma faixa vertical para Y ou horizontal para X.</li><li>Confirme os valores De e Até; Enter confirma, Esc cancela.</li><li>Ajuste posição e marca em Inspetor → Gráfico.</li></ol></div>}
      {adapter.controller.loadWarning && <p className="figure-warning" role="alert">{adapter.controller.loadWarning}</p>}
      {scene.preflight.filter((issue) => issue.severity === "warning").map((issue, index) => <p className="figure-warning" role="status" key={`${issue.seriesId ?? issue.axisId ?? "scene"}-${index}`}>{issue.message}</p>)}
      {customizing && <div className="hotbar-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) cancelCustomizer(); }}>
        <section className="hotbar-modal" role="dialog" aria-modal="true" aria-label="Personalizar barra do gráfico" onKeyDown={(event) => { if (event.key === "Escape") cancelCustomizer(); }}>
          <header><div><h2>Personalizar barra do gráfico</h2><p>Escolha e organize as ferramentas exibidas no gráfico.</p></div><button type="button" aria-label="Fechar" onClick={cancelCustomizer}>×</button></header>
          <div className="hotbar-modal-body"><div className="hotbar-modal-tools">
            {([['view', 'VISTA'], ['annotate', 'ANOTAR'], ['figure', 'FIGURA'], ['data', 'DADOS']] as const).map(([group, title]) => <div key={group} className="hotbar-modal-group"><h3>{title}</h3>{INITIAL_FIGURE_TOOLS.filter((tool) => tool.group === group).map((tool) => <div className="hotbar-modal-tool" key={tool.id}>
              <label><input type="checkbox" checked={preferences.toolIds.includes(tool.id)} onChange={(event) => updatePreferences({ toolIds: event.target.checked ? [...preferences.toolIds, tool.id] : preferences.toolIds.filter((id) => id !== tool.id) })} /><Icon name={({ "axis-break": "break", pointer: "pointer", text: "text", arrow: "arrow", line: "line", rectangle: "rectangle" } as Partial<Record<FigureToolId, IconName>>)[tool.id] ?? "more"} /><span>{tool.label}</span></label>
              <input className="hotbar-shortcut" aria-label={`Atalho de ${tool.label}`} maxLength={1} value={preferences.shortcuts[tool.id] ?? tool.shortcut} onChange={(event) => updatePreferences({ shortcuts: { ...preferences.shortcuts, [tool.id]: event.target.value.slice(-1) } })} />
              <button type="button" aria-label={`Mover ${tool.label} para cima`} onClick={() => reorderTool(tool.id, -1)}>↑</button><button type="button" aria-label={`Mover ${tool.label} para baixo`} onClick={() => reorderTool(tool.id, 1)}>↓</button>
            </div>)}</div>)}
          </div><aside className="hotbar-modal-settings"><h3>Posição da barra</h3><div className="hotbar-segmented">{([['left','Esquerda'],['right','Direita'],['top','Topo'],['bottom','Base'],['floating','Flutuante']] as const).map(([id,label]) => <button type="button" key={id} aria-pressed={preferences.position === id} onClick={() => updatePreferences({ position: id })}>{label}</button>)}</div><h3>Tamanho dos ícones</h3><div className="hotbar-segmented">{([['small','Pequeno'],['medium','Médio'],['large','Grande']] as const).map(([id,label]) => <button type="button" key={id} aria-pressed={preferences.iconSize === id} onClick={() => updatePreferences({ iconSize: id })}>{label}</button>)}</div><label className="hotbar-label-option"><input type="checkbox" checked={preferences.showLabels} onChange={(event) => updatePreferences({ showLabels: event.target.checked })} />Mostrar rótulos</label><h3>Prévia</h3><div className={`hotbar-modal-preview preview-${preferences.position} size-${preferences.iconSize}`}>{preferences.toolIds.slice(0, 10).map((id) => <span key={id} title={INITIAL_FIGURE_TOOLS.find((tool) => tool.id === id)?.label}><Icon name={({ "axis-break": "break", pointer: "pointer", text: "text", arrow: "arrow", line: "line", rectangle: "rectangle" } as Partial<Record<FigureToolId, IconName>>)[id] ?? "more"} /></span>)}</div></aside></div>
          <footer><button type="button" onClick={() => updatePreferences({ ...DEFAULT_HOTBAR_PREFERENCES })}>Restaurar padrão</button><div><button type="button" onClick={cancelCustomizer}>Cancelar</button><button type="button" className="primary" onClick={() => setCustomizing(false)}>Concluir</button></div></footer>
        </section>
      </div>}
      <div className={`figure-workspace hotbar-${preferences.position}`}>
        {preferences.showHotbar && <nav className={`figure-hotbar size-${preferences.iconSize}${preferences.showLabels ? " show-labels" : ""}`} aria-label="Ferramentas do gráfico">
          {preferences.toolIds.slice(0, showMoreTools ? undefined : 10).map((id) => {
            const tool = INITIAL_FIGURE_TOOLS.find((entry) => entry.id === id);
            if (!tool) return null;
            const enabled = actionable.has(id);
            return (
              <button
                key={id}
                type="button"
                className={activeTool === id ? "active" : ""}
                disabled={!enabled}
                aria-pressed={activeTool === id}
                title={`${tool.label} (${preferences.shortcuts[id] ?? tool.shortcut})${enabled ? "" : " — disponível em etapa futura"}`}
                onClick={() => void invokeTool(id)}
              >
                <span className="tool-glyph" aria-hidden="true"><Icon name={({ "axis-break": "break", pointer: "pointer", text: "text", arrow: "arrow", line: "line", rectangle: "rectangle" } as Partial<Record<FigureToolId, IconName>>)[id] ?? "more"} /></span>
                {preferences.showLabels && <span>{tool.label}</span>}
              </button>
            );
          })}
          {preferences.toolIds.length > 10 && <button type="button" title={showMoreTools ? "Menos ferramentas" : "Mais ferramentas"} aria-label={showMoreTools ? "Menos ferramentas" : "Mais ferramentas"} onClick={() => setShowMoreTools((value) => !value)} aria-expanded={showMoreTools}><Icon name="more" /></button>}
        </nav>}
        <div className="figure-main">
          <div
            className={`figure-stage${activeTool === "axis-break" ? " break-drawing" : ""}`}
            ref={stageRef}
            tabIndex={0}
            role="group"
            aria-label="Figura científica. Use os atalhos indicados ou as teclas numéricas para ferramentas. A quebra de eixo pode ser focada com Tab."
            data-selected-object-id={snapshot.selectedObjectId ?? ""}
            onKeyDown={onStageKeyDown}
            onClick={selectObjectFromEvent}
            onPointerDown={startObjectDrag}
            onPointerMove={moveObjectDrag}
            onPointerUp={endObjectDrag}
            onPointerCancel={endObjectDrag}
          >
            <canvas ref={canvasRef} className="figure-canvas" aria-hidden="true" />
            <div className="figure-svg-overlay" dangerouslySetInnerHTML={{ __html: overlay }} />
            {breakDraft && <div className="axis-break-draft" style={{ left: breakDraft.x, top: breakDraft.y, width: breakDraft.width, height: breakDraft.height }} aria-hidden="true" />}
            {breakDraft && breakPending && <div className="axis-break-confirm" role="group" aria-label="Confirmar quebra de eixo" onPointerDown={(event) => event.stopPropagation()}><strong>Quebra no eixo {scene.panels[0]?.yAxis.id === breakDraft.axisId ? "Y" : "X"}</strong><label>De<input type="number" value={breakDraft.from} onChange={(event) => setBreakDraft({ ...breakDraft, from: Number(event.target.value) })} onKeyDown={(event) => { if (event.key === "Enter") void confirmBreak(); if (event.key === "Escape") { setBreakDraft(null); setBreakPending(false); } }} /></label><label>Até<input type="number" value={breakDraft.to} onChange={(event) => setBreakDraft({ ...breakDraft, to: Number(event.target.value) })} onKeyDown={(event) => { if (event.key === "Enter") void confirmBreak(); if (event.key === "Escape") { setBreakDraft(null); setBreakPending(false); } }} /></label><button type="button" onClick={() => void confirmBreak()}>Confirmar</button><button type="button" onClick={() => { setBreakDraft(null); setBreakPending(false); }}>Cancelar</button></div>}
          </div>
          <aside className="object-inspector" aria-label="Objetos da figura">
            <h3>Objetos</h3>
            {snapshot.spec.objects.length === 0 ? <p>Nenhum objeto na figura.</p> : snapshot.spec.objects.map((object) => <div className="object-row" key={object.id}>
              <button type="button" aria-pressed={snapshot.selectedObjectId === object.id} onClick={() => adapter.controller.selectObject(object.id)}>{object.id} · {object.kind}</button>
              <label><input type="checkbox" checked={object.visible !== false} aria-label={`Visibilidade de ${object.id}`} onChange={(event) => void adapter.controller.setObjectVisible(object.id, event.target.checked).then(refreshHistory).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)))} />Visível</label>
              <button type="button" onClick={() => { adapter.controller.selectObject(object.id); void adapter.controller.removeSelected().then(refreshHistory); }}>Remover</button>
            </div>)}
            {selectedObject?.kind === "text" && <label>Texto
              <input value={selectedObject.text} onChange={(event) => void editSelectedObject({ text: event.target.value })} />
            </label>}
            {snapshot.selectedObjectId !== null && <button type="button" onClick={() => void adapter.controller.removeSelected().then(refreshHistory)}>Remover selecionado</button>}
          </aside>
        </div>
      </div>
      {error !== null && <p className="error" role="alert">Erro na figura: {error}</p>}
      {exportPreview !== null && (
        <figure className="png-export-preview">
          <figcaption>Prévia {exportPreviewFormat} da figura</figcaption>
          <img src={exportPreview} alt="Prévia exportada da figura DRX sintética" />
        </figure>
      )}
    </section>
  );
}
