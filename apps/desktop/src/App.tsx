import { DockviewReact, themeDark, themeLight, type DockviewApi, type DockviewReadyEvent } from "dockview-react";
import { TauriHost, type HistoryState, type ProjectTree } from "@plotfast/core";
import { Component, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { StorageLike } from "@plotfast/ui";
import { FigureEditor } from "./FigureEditor.js";
import { Icon, type IconName } from "./Icons.js";
import { AnalysisPanel } from "./AnalysisPanel.js";
import { TextImportWizard } from "./TextImportWizard.js";
import { DatasetTable } from "./DatasetTable.js";
import { DesktopFigureAdapter } from "./figure-adapter.js";
import {
  loadWorkspaceLayout,
  saveWorkspaceLayout,
  WORKSPACE_PANEL_IDS,
  type WorkspacePanelId,
} from "./workspace-layout.js";

const host = new TauriHost();

function preferenceStorage(): StorageLike {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined };
  }
}

function addWorkspacePanel(api: DockviewApi, id: WorkspacePanelId, activate = false): void {
  if (api.getPanel(id) !== undefined) {
    if (activate) api.getPanel(id)?.api.setActive();
    return;
  }

  if (id === "home") {
    api.addPanel({ id, component: id, title: "Início", inactive: !activate, minimumWidth: 420 });
    return;
  }

  if (api.getPanel("home") === undefined) addWorkspacePanel(api, "home");
  if (id === "figure" || id === "table") {
    api.addPanel({
      id,
      component: id,
      title: id === "figure" ? "Gráfico" : "Tabela",
      position: { referencePanel: "home", direction: "within" },
      inactive: !activate,
    });
    return;
  }

  if (api.getPanel("figure") === undefined) addWorkspacePanel(api, "figure");
  if (id === "analysis") {
    api.addPanel({
      id, component: id, title: "Análise / Ajuste",
      position: { referencePanel: "figure", direction: "below" },
      initialHeight: 220, minimumHeight: 160, inactive: !activate,
    });
  } else {
    api.addPanel({
      id, component: id, title: "Inspetor",
      position: { referencePanel: "figure", direction: "right" },
      initialWidth: 320, minimumWidth: 280, maximumWidth: 480, inactive: !activate,
    });
  }
}

function createInitialLayout(api: DockviewApi): void {
  for (const id of WORKSPACE_PANEL_IDS) addWorkspacePanel(api, id, id === "home");
}

function Explorer({ tree, onOpenFigure }: { tree: ProjectTree | null; onOpenFigure: () => void }): React.JSX.Element {
  return (
    <aside className="workspace-explorer" aria-label="Explorador do projeto">
      <div className="explorer-heading"><span>Explorador</span><span className="eyebrow">LOCAL</span></div>
      {tree === null ? (
        <p className="explorer-empty">Abra um projeto para ver amostras, medições e figuras.</p>
      ) : (
        <div className="explorer-tree">
          <div className="explorer-group-label">AMOSTRAS</div>
          {tree.samples.map((sample) => (
            <section className="explorer-sample" key={sample.id}>
              <strong title={sample.name}>{sample.name}</strong>
              {sample.formula !== null && <small>{sample.formula}</small>}
              {sample.measurements.map((measurement) => (
                <button className="explorer-item" key={measurement.id} onClick={onOpenFigure}>
                  <span aria-hidden="true">◦</span>{measurement.technique} · {measurement.id}
                </button>
              ))}
            </section>
          ))}
          {tree.looseMeasurements.length > 0 && <div className="explorer-group-label">DADOS AVULSOS</div>}
          {tree.looseMeasurements.map((measurement) => (
            <button className="explorer-item" key={measurement.id} onClick={onOpenFigure}>
              <span aria-hidden="true">◦</span>{measurement.technique} · {measurement.id}
            </button>
          ))}
          <button className="explorer-item explorer-figure" onClick={onOpenFigure}>
            <span aria-hidden="true">▧</span>Figura DRX
          </button>
        </div>
      )}
    </aside>
  );
}

function HomePanel({
  path, setPath, busy, error, onSubmit, onChooseProject, onCreateProject, handle, readOnly, onImported, onImportError,
}: {
  path: string;
  setPath: (path: string) => void;
  busy: boolean;
  error: string | null;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onChooseProject: () => void;
  onCreateProject: () => void;
  handle: string | null;
  readOnly: boolean;
  onImported: (datasetId: string) => Promise<void>;
  onImportError: (error: string | null) => void;
}): React.JSX.Element {
  return (
    <section className="home-panel">
      <div className="home-welcome">
        <h1>O que você quer analisar hoje?</h1>
        <p>Solte o arquivo do equipamento em qualquer lugar da janela: o PlotFast reconhece o formato e abre o gráfico.</p>
      </div>
      <div className="home-import-row">
        <TextImportWizard host={host} handle={handle} readOnly={readOnly} onImported={onImported} onImportError={onImportError} />
        <aside className="home-before-drop"><h2>ANTES DE SOLTAR</h2><label>Técnica<select defaultValue="auto"><option value="auto">Detectar automaticamente</option><option value="drx">DRX</option></select></label><label>Equipamento<select defaultValue="auto"><option value="auto">Detectar automaticamente</option></select></label><p>O formato é conferido na prévia antes da importação.</p></aside>
      </div>
      <div className="home-lower-row"><div className="home-card home-project-card">
        <div className="home-card-title"><h2>PROJETOS RECENTES</h2><button type="button" disabled={busy} onClick={onChooseProject}>Abrir projeto...</button></div>
        <p>Abra um projeto local <code>.plotfast</code> existente ou crie um novo.</p>
        <form className="open-form" onSubmit={onSubmit}>
          <label htmlFor="project-path">Caminho do projeto</label>
          <div className="project-open-row">
            <input id="project-path" value={path} onChange={(event) => setPath(event.target.value)} required />
            <button type="submit" disabled={busy}>{busy ? "Abrindo…" : "Abrir projeto"}</button>
          </div>
        </form>
        <button type="button" className="create-project-button" disabled={busy} onClick={onCreateProject}>
          {busy ? "Preparando projeto…" : "Novo projeto…"}
        </button>
        {error !== null && <p className="error" role="alert">Falha no projeto: {error}</p>}
      </div>
      <div className="home-modules home-card">
        <h2>MÓDULOS</h2>
        <div className="module-cards">
          <article><span aria-hidden="true">▦</span><strong>Tabela</strong><small>Dados tabulares</small></article>
          <article><span aria-hidden="true">⌁</span><strong>Gráfico</strong><small>Figura científica</small></article>
          <article><span aria-hidden="true">ƒ</span><strong>Análise</strong><small>Ajuste e resultados</small></article>
        </div>
      </div></div>
    </section>
  );
}

function EmptyWorkspacePanel({ title, detail }: { title: string; detail: string }): React.JSX.Element {
  return (
    <section className="empty-workspace-panel">
      <span className="empty-panel-icon" aria-hidden="true">◌</span>
      <h2>{title}</h2>
      <p>{detail}</p>
    </section>
  );
}

function InspectorPanel({ tree, figureAdapter }: { tree: ProjectTree | null; figureAdapter: DesktopFigureAdapter | null }): React.JSX.Element {
  const [tab, setTab] = useState<"series" | "figure" | "objects" | "analysis">("figure");
  const [snapshot, setSnapshot] = useState<ReturnType<DesktopFigureAdapter["controller"]["snapshot"]> | null>(figureAdapter?.controller.snapshot() ?? null);
  useEffect(() => figureAdapter?.controller.subscribe(setSnapshot), [figureAdapter]);
  return (
    <section className="inspector-panel">
      <header><span className="eyebrow">CONTEXTO</span><h2>Inspetor</h2></header>
      {tree === null ? (
        <p>Abra um projeto para inspecionar seus objetos.</p>
      ) : figureAdapter === null ? (
        <p>Selecione um objeto no explorador ou em uma figura.</p>
      ) : (
        <>
          <nav className="inspector-tabs" aria-label="Contexto do inspetor">
            {([["series", "Série"], ["figure", "Gráfico"], ["objects", "Objetos"], ["analysis", "Análise"]] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
          </nav>
          {tab === "figure" && <><h3>Figura</h3><dl><dt>Painéis</dt><dd>{snapshot?.spec.panels.length ?? 0}</dd><dt>Séries</dt><dd>{snapshot?.spec.panels.reduce((sum, panel) => sum + panel.series.length, 0) ?? 0}</dd></dl></>}
          {tab === "series" && <div>{snapshot?.spec.panels.flatMap((panel) => panel.series).map((series) => <p key={series.id}>{series.id} · {series.kind} · {series.visible ? "visível" : "oculta"}</p>)}</div>}
          {tab === "objects" && <div className="inspector-object-list">{snapshot?.spec.objects.length ? snapshot.spec.objects.map((object) => <div key={object.id}>
            <button type="button" aria-pressed={snapshot.selectedObjectId === object.id} onClick={() => figureAdapter.controller.selectObject(object.id)}>{object.id} · {object.kind}</button>
            <label><input type="checkbox" checked={object.visible !== false} onChange={(event) => void figureAdapter.controller.setObjectVisible(object.id, event.target.checked)} />Visível</label>
          </div>) : <p>Nenhum objeto nesta figura.</p>}</div>}
          {tab === "analysis" && <p>Dados e ajustes permanecem ligados ao dataset; nenhum resultado de ajuste foi aplicado.</p>}
        </>
      )}
    </section>
  );
}

interface WorkspacePanelContextValue {
  path: string;
  setPath: (path: string) => void;
  busy: boolean;
  error: string | null;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onChooseProject: () => void;
  onCreateProject: () => void;
  tree: ProjectTree | null;
  figureAdapter: DesktopFigureAdapter | null;
  onHistoryChange: (history: HistoryState) => void;
  handle: string | null;
  readOnly: boolean;
  onImported: (datasetId: string) => Promise<void>;
  onImportError: (error: string | null) => void;
  refreshTree: () => Promise<void>;
  preferredDatasetId: string | null;
  onTableHistory: (history: HistoryState) => void;
}

const WorkspacePanelContext = createContext<WorkspacePanelContextValue | null>(null);

function useWorkspacePanelContext(): WorkspacePanelContextValue {
  const context = useContext(WorkspacePanelContext);
  if (context === null) throw new Error("Workspace panel rendered outside its provider");
  return context;
}

function HomeDockPanel(): React.JSX.Element {
  const context = useWorkspacePanelContext();
  return <HomePanel path={context.path} setPath={context.setPath} busy={context.busy}
    error={context.error} onSubmit={context.onSubmit} handle={context.handle}
    onChooseProject={context.onChooseProject} onCreateProject={context.onCreateProject}
    readOnly={context.readOnly} onImported={context.onImported} onImportError={context.onImportError} />;
}

function FigureDockPanel(): React.JSX.Element {
  const { figureAdapter, onHistoryChange } = useWorkspacePanelContext();
  return figureAdapter === null
    ? <EmptyWorkspacePanel title="Gráfico" detail="Abra um projeto em Início para carregar a figura." />
    : <FigureErrorBoundary key={figureAdapter.controller.snapshot().spec.figureId}><FigureEditor adapter={figureAdapter} onHistoryChange={onHistoryChange} /></FigureErrorBoundary>;
}

class FigureErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(error: unknown): { error: string } { return { error: error instanceof Error ? error.message : String(error) }; }
  render(): ReactNode {
    return this.state.error === null ? this.props.children : <section className="figure-error" role="alert"><h2>Não foi possível desenhar esta figura</h2><p>{this.state.error}</p><button type="button" onClick={() => this.setState({ error: null })}>Tentar novamente</button></section>;
  }
}

function TableDockPanel(): React.JSX.Element {
  const context = useWorkspacePanelContext();
  const measurements = [...(context.tree?.samples.flatMap((sample) => sample.measurements) ?? []), ...(context.tree?.looseMeasurements ?? [])];
  return <DatasetTable host={host} handle={context.handle} readOnly={context.readOnly} measurements={measurements} preferredDatasetId={context.preferredDatasetId}
    onHistory={context.onTableHistory} onChanged={context.refreshTree} />;
}

function AnalysisDockPanel(): React.JSX.Element {
  const context = useWorkspacePanelContext();
  const measurements = [...(context.tree?.samples.flatMap((sample) => sample.measurements) ?? []), ...(context.tree?.looseMeasurements ?? [])];
  return <AnalysisPanel host={host} handle={context.handle} measurements={measurements} adapter={context.figureAdapter}
    readOnly={context.readOnly} onHistory={context.onHistoryChange} />;
}

function InspectorDockPanel(): React.JSX.Element {
  const { tree, figureAdapter } = useWorkspacePanelContext();
  return <InspectorPanel tree={tree} figureAdapter={figureAdapter} />;
}

const WORKSPACE_COMPONENTS = {
  home: HomeDockPanel,
  table: TableDockPanel,
  figure: FigureDockPanel,
  analysis: AnalysisDockPanel,
  inspector: InspectorDockPanel,
};

export function App(): React.JSX.Element {
  const [path, setPath] = useState("");
  const [handle, setHandle] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState(false);
  const [tree, setTree] = useState<ProjectTree | null>(null);
  const [figureAdapter, setFigureAdapter] = useState<DesktopFigureAdapter | null>(null);
  const [history, setHistory] = useState<HistoryState | null>(null);
  const [preferredDatasetId, setPreferredDatasetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [explorerCollapsed, setExplorerCollapsed] = useState(false);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(() =>
    document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  const [activePanelId, setActivePanelId] = useState<WorkspacePanelId>("home");
  const dockApi = useRef<DockviewApi | null>(null);
  const storage = useMemo(preferenceStorage, []);

  useEffect(() => () => {
    if (handle !== null) void host.closeProject(handle);
  }, [handle]);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setResolvedTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (figureAdapter === null) {
      setHistory(null);
      return;
    }
    void figureAdapter.historyState().then(setHistory).catch(() => setHistory(null));
  }, [figureAdapter]);

  const activateProjectPath = useCallback(async (projectPath: string, create: boolean): Promise<void> => {
    setBusy(true);
    setError(null);
    let openedHandle: string | null = null;
    try {
      const opened = create ? await host.createProject(projectPath) : await host.openProject(projectPath);
      openedHandle = opened.handle;
      const figure = await DesktopFigureAdapter.open(host, opened.handle);
      setPath(projectPath);
      setHandle(opened.handle);
      setReadOnly(opened.readOnly);
      setTree(opened.tree);
      setFigureAdapter(figure);
      dockApi.current?.getPanel("figure")?.api.setActive();
      setActivePanelId("figure");
    } catch (cause) {
      if (openedHandle !== null) await host.closeProject(openedHandle).catch(() => undefined);
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }, []);

  const openProject = useCallback((event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void activateProjectPath(path.trim(), false);
  }, [activateProjectPath, path]);

  const chooseProject = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const selectedPath = await host.chooseProjectFile();
      if (selectedPath !== null) await activateProjectPath(selectedPath, false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [activateProjectPath]);

  const createProject = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const selectedPath = await host.chooseNewProjectPath();
      if (selectedPath !== null) await activateProjectPath(selectedPath, true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [activateProjectPath]);

  const refreshTree = useCallback(async (): Promise<void> => {
    if (handle === null) return;
    const [nextTree, nextFigure] = await Promise.all([host.projectTree(handle), DesktopFigureAdapter.open(host, handle)]);
    setTree(nextTree);
    setFigureAdapter(nextFigure);
    const currentHistory = await host.historyState(handle);
    setHistory(currentHistory);
  }, [handle]);

  const refreshAfterImport = useCallback(async (datasetId: string): Promise<void> => {
    if (handle === null) return;
    const [nextTree, nextFigure, nextHistory] = await Promise.all([
      host.projectTree(handle),
      DesktopFigureAdapter.open(host, handle),
      host.historyState(handle),
    ]);
    setTree(nextTree);
    setFigureAdapter(nextFigure);
    setHistory(nextHistory);
    setPreferredDatasetId(datasetId);
    dockApi.current?.getPanel("table")?.api.setActive();
    setActivePanelId("table");
  }, [handle]);

  const activatePanel = useCallback((id: WorkspacePanelId): void => {
    if (dockApi.current === null) return;
    addWorkspacePanel(dockApi.current, id, true);
    setActivePanelId(id);
  }, []);

  const onDockviewReady = useCallback((event: DockviewReadyEvent): void => {
    dockApi.current = event.api;
    const saved = loadWorkspaceLayout(storage);
    let restored = false;
    if (saved !== null) {
      try {
        event.api.fromJSON(saved);
        restored = true;
      } catch {
        event.api.clear();
      }
    }
    if (!restored) createInitialLayout(event.api);
    if (event.api.getPanel("inspector") === undefined) addWorkspacePanel(event.api, "inspector");
    const active = event.api.panels.find((panel) => panel.api.isActive)?.id;
    if (active !== undefined && WORKSPACE_PANEL_IDS.includes(active as WorkspacePanelId)) {
      setActivePanelId(active as WorkspacePanelId);
    }
    const persist = (): void => {
      if (event.api.totalPanels > 0) saveWorkspaceLayout(storage, event.api.toJSON());
    };
    event.api.onDidActivePanelChange(({ panel }) => {
      if (panel !== undefined && WORKSPACE_PANEL_IDS.includes(panel.id as WorkspacePanelId)) {
        setActivePanelId(panel.id as WorkspacePanelId);
      }
    });
    event.api.onDidLayoutChange(persist);
    persist();
  }, [storage]);

  async function runHistory(direction: "undo" | "redo"): Promise<void> {
    if (figureAdapter === null) return;
    try {
      if (direction === "undo") await figureAdapter.controller.undo();
      else await figureAdapter.controller.redo();
      setHistory(await figureAdapter.historyState());
      await refreshTree();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  function executeSearch(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key !== "Enter") return;
    const query = event.currentTarget.value.trim().toLocaleLowerCase();
    const target: WorkspacePanelId | undefined = query.includes("tabel") ? "table"
      : query.includes("gráf") || query.includes("graf") ? "figure"
      : query.includes("ajuste") || query.includes("anál") || query.includes("anal") ? "analysis"
      : query.includes("insp") ? "inspector"
      : query.length > 0 ? "home" : undefined;
    if (target !== undefined) activatePanel(target);
  }

  const panelContext = useMemo<WorkspacePanelContextValue>(() => ({
    path, setPath, busy, error, onSubmit: (event) => { openProject(event); },
    onChooseProject: () => { void chooseProject(); }, onCreateProject: () => { void createProject(); },
    tree, figureAdapter, onHistoryChange: setHistory, handle, readOnly, onImported: refreshAfterImport, onImportError: setImportError,
    preferredDatasetId, refreshTree, onTableHistory: setHistory,
  }), [path, busy, error, openProject, chooseProject, createProject, tree, figureAdapter, handle, readOnly, refreshAfterImport, preferredDatasetId, refreshTree]);

  return (
    <main className={`app-shell explorer-${explorerCollapsed ? "collapsed" : "open"}`}>
      <header className="workspace-topbar">
        <div className="workspace-brand"><span className="brand-mark" aria-hidden="true">P</span><strong>PlotFast</strong></div>
        <div className="project-state"><span className={`state-indicator ${tree === null ? "idle" : "ready"}`} />
          {tree === null ? "Nenhum projeto aberto" : `${tree.sampleCount} amostra(s) · projeto local`}</div>
        <div className="topbar-history" aria-label="Histórico do projeto">
          <button type="button" aria-label="Desfazer" title="Desfazer" disabled={!history?.canUndo} onClick={() => void runHistory("undo")}>↶</button>
          <button type="button" aria-label="Refazer" title="Refazer" disabled={!history?.canRedo} onClick={() => void runHistory("redo")}>↷</button>
        </div>
        <label className="command-search"><span aria-hidden="true">⌕</span>
          <input aria-label="Buscar painéis e comandos" placeholder="Buscar painéis e comandos…" onKeyDown={executeSearch} />
          <kbd>↵</kbd>
        </label>
      </header>

      <div className="workspace-main">
        <nav className="workspace-rail" aria-label="Navegação principal">
          <button type="button" className="rail-toggle" aria-label={explorerCollapsed ? "Mostrar explorador" : "Recolher explorador"}
            title={explorerCollapsed ? "Mostrar explorador" : "Recolher explorador"}
            onClick={() => setExplorerCollapsed((collapsed) => !collapsed)}>{explorerCollapsed ? "☷" : "◧"}</button>
          <div className="rail-divider" />
          <RailButton label="Início" glyph="home" active={activePanelId === "home"} onClick={() => activatePanel("home")} />
          <RailButton label="Tabela" glyph="table" active={activePanelId === "table"} onClick={() => activatePanel("table")} />
          <RailButton label="Gráfico" glyph="chart" active={activePanelId === "figure"} onClick={() => activatePanel("figure")} />
          <RailButton label="Análise / Ajuste" glyph="analysis" active={activePanelId === "analysis"} onClick={() => activatePanel("analysis")} />
          <div className="rail-spacer" />
          <RailButton label="Inspetor" glyph="panel" active={activePanelId === "inspector"} onClick={() => activatePanel("inspector")} />
        </nav>

        <Explorer tree={tree} onOpenFigure={() => activatePanel("figure")} />

        <WorkspacePanelContext.Provider value={panelContext}>
          <section className="dockview-region" aria-label="Área de trabalho">
            <DockviewReact
              className="workspace-dockview"
              components={WORKSPACE_COMPONENTS}
              theme={resolvedTheme === "dark" ? themeDark : themeLight}
              onReady={onDockviewReady}
              watermarkComponent={() => <div className="dockview-watermark">PlotFast Desktop</div>}
            />
          </section>
        </WorkspacePanelContext.Provider>
      </div>

      <footer className="workspace-status" aria-label="Barra de estado">
        <span><span className="status-dot" />{tree === null ? "Pronto" : "Projeto local aberto"}</span>
        <span>{tree === null ? "Dados preservados no dispositivo" : `${tree.measurementCount} medição(ões)`}</span>
        <span className="status-spacer" />
        {(importError ?? error) !== null && <span className="status-error" role="alert">{importError ?? error}</span>}
        <span>PlotFast Desktop · F1</span>
      </footer>
    </main>
  );
}

function RailButton({ label, glyph, active, onClick }: {
  label: string;
  glyph: IconName;
  active: boolean;
  onClick: () => void;
}): React.JSX.Element {
  return <button type="button" className={`rail-button${active ? " active" : ""}`} aria-label={label}
    aria-current={active ? "page" : undefined} title={label} onClick={onClick}><Icon name={glyph} /></button>;
}
