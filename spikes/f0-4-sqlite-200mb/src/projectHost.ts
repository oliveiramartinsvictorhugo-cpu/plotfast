// projectHost.ts — ponte TS (PlotFastHost) para o núcleo Rust do Spike F0-4.
//
// O webview nunca fala SQL: chama estes comandos, que o núcleo Rust atende
// contra o arquivo .plotfast (SQLite). Tarefa 4: abertura rápida + árvore
// só-metadados + leitura lazy de bloco. applyChange/reopenAndReport = Tarefas 5-6.

import { invoke } from "@tauri-apps/api/core";

export interface MeasurementNode {
  id: string;
  technique: string;
  instrumentProfile: string;
  acquiredAt: string;
  datasetId: string | null;
  nRows: number | null;
  nChunks: number | null;
}

export interface SampleNode {
  id: string;
  name: string;
  formula: string | null;
  measurements: MeasurementNode[];
}

export interface ProjectTree {
  applicationIdOk: boolean;
  integrityOk: boolean;
  sampleCount: number;
  measurementCount: number;
  samples: SampleNode[];
}

export interface OpenResult {
  tree: ProjectTree;
  /** Tempo medido "open → árvore pronta", em ms. */
  openMs: number;
}

export interface ChangeResult {
  stepId: string;
  figureId: string;
  historySeq: number;
  /** Tempo de commit da alteração incremental, em ms. */
  commitMs: number;
}

export interface RecoveryReport {
  integrityOk: boolean;
  historyCount: number;
  lastCommittedChange: number | null;
  message: string;
}

/** Ponte fina para o núcleo Rust. Uma instância por aplicação. */
export const PlotFastHost = {
  /** Teste de ponte: deve devolver "pong". */
  ping(): Promise<string> {
    return invoke<string>("ping");
  },

  /**
   * Abre, valida (WAL + application_id + integrity_check) e monta a árvore
   * (só metadados), medindo o tempo "open → árvore pronta". Nenhum BLOB é
   * carregado na abertura.
   */
  openProject(path: string): Promise<OpenResult> {
    return invoke<OpenResult>("open_project", { path });
  },

  /** Monta só a árvore do explorador (só metadados). */
  projectTree(path: string): Promise<ProjectTree> {
    return invoke<ProjectTree>("project_tree", { path });
  },

  /** Lê um bloco de um dataset sob demanda (I/O incremental de BLOB). */
  readChunk(path: string, datasetId: string, chunkIndex: number): Promise<Uint8Array> {
    return invoke<Uint8Array>("read_chunk", { path, datasetId, chunkIndex });
  },

  /**
   * Aplica uma alteração pequena (novo step + figure + history com inverso) em
   * transação única (WAL); devolve os ids inseridos e o tempo de commit (ms).
   */
  applyChange(path: string, datasetId: string, n: number): Promise<ChangeResult> {
    return invoke<ChangeResult>("apply_change", { path, datasetId, n });
  },

  /** Checkpoint TRUNCATE do WAL. Devolve [frames_no_log, frames_aplicadas]. */
  checkpoint(path: string): Promise<[number, number]> {
    return invoke<[number, number]>("checkpoint", { path });
  },

  /** Reabre após fechamento à força e relata o que foi recuperado/descartado. */
  reopenAndReport(path: string): Promise<RecoveryReport> {
    return invoke<RecoveryReport>("reopen_and_report", { path });
  },

  // --- Autobench (Tarefa 8) ---

  /** Gera o .plotfast de ~200 MB de medição e devolve o caminho. */
  benchPrepare(): Promise<string> {
    return invoke<string>("bench_prepare");
  },

  /**
   * Ciclo kill→reabrir+relatório de verdade: o núcleo lança o crash_harness,
   * que confirma `committed` alterações e se mata no `abortPoint`; devolve o
   * relatório de recuperação + tempo de reabertura.
   */
  simulateCrashAndReport(
    path: string,
    committed: number,
    abortPoint: "before-commit" | "after-commit" | "during-checkpoint",
  ): Promise<CrashCycleResult> {
    return invoke<CrashCycleResult>("simulate_crash_and_report", {
      path,
      committed,
      abortPoint,
    });
  },
};

export interface CrashCycleResult {
  report: RecoveryReport;
  rawDataIntact: boolean;
  harnessExitCode: number | null;
  reopenMs: number;
}
