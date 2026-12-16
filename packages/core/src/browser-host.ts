// BrowserHost — implementação em memória do PlotFastHost (design.md §3.3, opção
// 2: backend puro TS, sem WASM/SQLite).
//
// Valida o CONTRATO lógico (ordem de desfazer/refazer, truncamento do redo,
// igualdade de estado por serialização, erros de abertura, árvore de
// metadados). A semântica SQLite/WAL/recuperação NÃO é exercitada aqui — fica
// no TauriHost e nos testes nativos do núcleo (Tarefas 5–8). Serve ao Vitest e
// à "versão leve" de navegador (ADR-0001).

import type {
  MeasurementNode,
  ProjectHandle,
  ProjectTree,
  SampleNode,
} from "./model.js";
import {
  type Command,
  type CommandResult,
  type HistoryState,
  type OpenResult,
  type PlotFastHost,
  PlotFastHostError,
  type RecoveryReport,
  type UndoRedoResult,
} from "./host.js";

/** Estado inicial de um projeto em memória (fixture de teste). */
export interface BrowserProjectSeed {
  /** `false` simula um arquivo que não é `.plotfast` → erro NotPlotfast. */
  applicationIdOk?: boolean;
  /** `> 1` simula esquema mais novo → abre somente leitura (SchemaTooNew). */
  userVersion?: number;
  /** `false` simula falha de integridade → erro IntegrityFailed. */
  integrityOk?: boolean;
  samples?: SeedSample[];
  looseMeasurements?: MeasurementNode[];
  /** Steps pré-existentes (para o comando SetStepEnabled, §6). */
  steps?: { id: string; enabled: boolean }[];
  /** Blocos de dataset, por `datasetId` e índice (para readChunk). */
  chunks?: Record<string, ArrayBuffer[]>;
  /** Relatório de recuperação a devolver (simula abertura suja, R6). */
  recovery?: RecoveryReport | null;
}

interface SeedSample {
  id: string;
  name: string;
  formula?: string | null;
  measurements?: MeasurementNode[];
}

const CURRENT_SCHEMA_VERSION = 1;

/**
 * Operação reversível interna. O conjunto público `Command` (host.ts) é um
 * subconjunto; `RemoveSample` existe só como inverso de `AddSample` e não é
 * exposto na interface (o webview não remove amostras por este caminho nesta
 * spec). Manter os inversos tipados evita casts.
 */
type Op = Command | { kind: "RemoveSample"; id: string };

interface HistoryEntry {
  seq: number;
  op: Op;
  inverse: Op;
}

/** Estado mutável de um projeto aberto. */
interface ProjectState {
  path: string;
  readOnly: boolean;
  samples: Map<string, SampleNode>;
  looseMeasurements: MeasurementNode[];
  steps: Map<string, boolean>;
  figures: Map<string, string>;
  chunks: Record<string, ArrayBuffer[]>;
  /** Log imutável por `seq` crescente. */
  history: HistoryEntry[];
  /** Ponteiro undo/redo: nº de entradas ativas (0..history.length). */
  cursor: number;
  nextSeq: number;
  checkpoints: { name: string; seq: number }[];
  recovery: RecoveryReport | null;
}

/**
 * Host em memória. Registre projetos de teste com `seed(path, seed)` e abra-os
 * com `openProject(path)`.
 */
export class BrowserHost implements PlotFastHost {
  private readonly seeds = new Map<string, BrowserProjectSeed>();
  private readonly open = new Map<ProjectHandle, ProjectState>();
  private handleCounter = 0;

  /** Registra o estado inicial de um projeto num caminho (fixture). */
  seed(path: string, seed: BrowserProjectSeed = {}): void {
    this.seeds.set(path, seed);
  }

  async openProject(path: string): Promise<OpenResult> {
    const seed = this.seeds.get(path);
    if (seed === undefined) {
      throw new PlotFastHostError(
        "NotPlotfast",
        `Projeto não encontrado: ${path}`,
      );
    }
    if (seed.applicationIdOk === false) {
      throw new PlotFastHostError(
        "NotPlotfast",
        "application_id não corresponde a um .plotfast",
      );
    }
    if (seed.integrityOk === false) {
      throw new PlotFastHostError("IntegrityFailed", "integrity_check falhou");
    }
    const userVersion = seed.userVersion ?? CURRENT_SCHEMA_VERSION;
    const readOnly = userVersion > CURRENT_SCHEMA_VERSION;

    const state: ProjectState = {
      path,
      readOnly,
      samples: new Map(
        (seed.samples ?? []).map((s) => [
          s.id,
          {
            id: s.id,
            name: s.name,
            formula: s.formula ?? null,
            measurements: s.measurements ?? [],
          },
        ]),
      ),
      looseMeasurements: [...(seed.looseMeasurements ?? [])],
      steps: new Map((seed.steps ?? []).map((st) => [st.id, st.enabled])),
      figures: new Map(),
      chunks: seed.chunks ?? {},
      history: [],
      cursor: 0,
      nextSeq: 1,
      checkpoints: [],
      recovery: seed.recovery ?? null,
    };

    const handle: ProjectHandle = `mem-${++this.handleCounter}`;
    this.open.set(handle, state);
    return { handle, tree: buildTree(state), openMs: 0, readOnly };
  }

  async closeProject(handle: ProjectHandle): Promise<void> {
    // Sem conexão real; só libera o estado (espelha o checkpoint+release do núcleo).
    this.open.delete(handle);
  }

  async projectTree(handle: ProjectHandle): Promise<ProjectTree> {
    return buildTree(this.get(handle));
  }

  async figureSpec(handle: ProjectHandle, figureId: string): Promise<string | null> {
    return this.get(handle).figures.get(figureId) ?? null;
  }

  async readChunk(
    handle: ProjectHandle,
    datasetId: string,
    chunkIndex: number,
  ): Promise<ArrayBuffer> {
    const state = this.get(handle);
    const chunk = state.chunks[datasetId]?.[chunkIndex];
    if (chunk === undefined) {
      throw new Error(`Bloco inexistente: ${datasetId}#${chunkIndex}`);
    }
    return chunk;
  }

  async applyCommand(
    handle: ProjectHandle,
    cmd: Command,
  ): Promise<CommandResult> {
    const state = this.get(handle);
    this.assertWritable(state);
    const inverse = applyOp(state, cmd);

    // Cursor no meio → o redo é descartado (semântica de editor; design.md §4).
    if (state.cursor < state.history.length) {
      const discarded = state.history.slice(state.cursor);
      state.history.length = state.cursor;
      const discardedSeqs = new Set(discarded.map((e) => e.seq));
      state.checkpoints = state.checkpoints.filter(
        (c) => !discardedSeqs.has(c.seq),
      );
    }

    const seq = state.nextSeq++;
    state.history.push({ seq, op: cmd, inverse });
    state.cursor = state.history.length;
    return { historyPosition: state.cursor, seq };
  }

  async undo(handle: ProjectHandle): Promise<UndoRedoResult> {
    const state = this.get(handle);
    this.assertWritable(state);
    if (state.cursor === 0) {
      return { applied: false, historyPosition: 0 };
    }
    const entry = state.history[state.cursor - 1];
    if (entry === undefined) {
      return { applied: false, historyPosition: state.cursor };
    }
    applyOp(state, entry.inverse);
    state.cursor -= 1;
    return { applied: true, historyPosition: state.cursor };
  }

  async redo(handle: ProjectHandle): Promise<UndoRedoResult> {
    const state = this.get(handle);
    this.assertWritable(state);
    if (state.cursor >= state.history.length) {
      return { applied: false, historyPosition: state.cursor };
    }
    const entry = state.history[state.cursor];
    if (entry === undefined) {
      return { applied: false, historyPosition: state.cursor };
    }
    applyOp(state, entry.op);
    state.cursor += 1;
    return { applied: true, historyPosition: state.cursor };
  }

  async historyState(handle: ProjectHandle): Promise<HistoryState> {
    const state = this.get(handle);
    return {
      position: state.cursor,
      length: state.history.length,
      canUndo: state.cursor > 0,
      canRedo: state.cursor < state.history.length,
      checkpoints: state.checkpoints.map((c) => ({ ...c })),
    };
  }

  async createCheckpoint(handle: ProjectHandle, name: string): Promise<number> {
    const state = this.get(handle);
    this.assertWritable(state);
    const seq = state.cursor === 0 ? 0 : state.history[state.cursor - 1]?.seq ?? 0;
    state.checkpoints = state.checkpoints.filter((mark) => mark.name !== name);
    state.checkpoints.push({ name, seq });
    return state.cursor;
  }

  async recoveryReport(handle: ProjectHandle): Promise<RecoveryReport | null> {
    return this.get(handle).recovery;
  }

  // --- Auxiliar de teste --------------------------------------------------

  /**
   * Serializa o estado lógico relevante (amostras + steps + avulsas), para o
   * critério de igualdade por hash do contrato (R5.3, nível lógico). Independe
   * do histórico, da ordem de inserção e de referências.
   */
  snapshot(handle: ProjectHandle): string {
    const state = this.get(handle);
    const samples = [...state.samples.values()]
      .map((s) => ({ id: s.id, name: s.name, formula: s.formula }))
      .sort((a, b) => a.id.localeCompare(b.id));
    const steps = [...state.steps.entries()]
      .map(([id, enabled]) => ({ id, enabled }))
      .sort((a, b) => a.id.localeCompare(b.id));
    const loose = [...state.looseMeasurements]
      .map((m) => m.id)
      .sort((a, b) => a.localeCompare(b));
    return JSON.stringify({ samples, steps, loose });
  }

  // --- Internos -----------------------------------------------------------

  private get(handle: ProjectHandle): ProjectState {
    const state = this.open.get(handle);
    if (state === undefined) {
      throw new Error(`Handle de projeto inválido ou fechado: ${handle}`);
    }
    return state;
  }

  private assertWritable(state: ProjectState): void {
    if (state.readOnly) {
      throw new Error("Projeto aberto em somente leitura (esquema mais novo)");
    }
  }
}

/**
 * Aplica uma operação ao estado e devolve o seu inverso. Pura em relação ao
 * histórico (não mexe no cursor nem no log). É o coração reversível do host.
 */
function applyOp(state: ProjectState, op: Op): Op {
  switch (op.kind) {
    case "AddSample": {
      if (state.samples.has(op.id)) {
        throw new Error(`Amostra já existe: ${op.id}`);
      }
      state.samples.set(op.id, {
        id: op.id,
        name: op.name,
        formula: op.formula ?? null,
        measurements: [],
      });
      return { kind: "RemoveSample", id: op.id };
    }
    case "RemoveSample": {
      const sample = state.samples.get(op.id);
      if (sample === undefined) {
        throw new Error(`Amostra inexistente: ${op.id}`);
      }
      state.samples.delete(op.id);
      const add: Command = {
        kind: "AddSample",
        id: sample.id,
        name: sample.name,
        ...(sample.formula !== null ? { formula: sample.formula } : {}),
      };
      return add;
    }
    case "RenameSample": {
      const sample = state.samples.get(op.id);
      if (sample === undefined) {
        throw new Error(`Amostra inexistente: ${op.id}`);
      }
      if (sample.name !== op.from) {
        throw new Error(
          `Nome atual (${sample.name}) difere de 'from' (${op.from})`,
        );
      }
      sample.name = op.to;
      return { kind: "RenameSample", id: op.id, from: op.to, to: op.from };
    }
    case "SetStepEnabled": {
      if (!state.steps.has(op.stepId)) {
        throw new Error(`Step inexistente: ${op.stepId}`);
      }
      state.steps.set(op.stepId, op.enabled);
      return { kind: "SetStepEnabled", stepId: op.stepId, enabled: !op.enabled };
    }
    case "SetFigureSpec": {
      const previous = state.figures.get(op.id) ?? null;
      if (previous !== op.from) throw new Error(`FigureSpec atual divergente: ${op.id}`);
      if (op.to === null) {
        state.figures.delete(op.id);
      } else {
        const value: unknown = JSON.parse(op.to);
        if (typeof value !== "object" || value === null ||
          (value as { figureId?: unknown }).figureId !== op.id ||
          (value as { schemaVersion?: unknown }).schemaVersion !== 1) {
          throw new Error(`FigureSpec inválido: ${op.id}`);
        }
        state.figures.set(op.id, op.to);
      }
      return { kind: "SetFigureSpec", id: op.id, from: op.to, to: previous };
    }
  }
}

function buildTree(state: ProjectState): ProjectTree {
  const samples = [...state.samples.values()];
  const measurementCount =
    samples.reduce((n, s) => n + s.measurements.length, 0) +
    state.looseMeasurements.length;
  return {
    applicationIdOk: true,
    sampleCount: samples.length,
    measurementCount,
    samples: samples.map((s) => ({
      ...s,
      measurements: s.measurements.map((m) => ({ ...m })),
    })),
    looseMeasurements: state.looseMeasurements.map((m) => ({ ...m })),
  };
}
