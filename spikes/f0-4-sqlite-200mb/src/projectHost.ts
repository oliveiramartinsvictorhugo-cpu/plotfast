// projectHost.ts — ponte TS (PlotFastHost) para o núcleo Rust do Spike F0-4.
//
// O webview nunca fala SQL: chama estes comandos, que o núcleo Rust atende
// contra o arquivo .plotfast (SQLite). Scaffold da Tarefa 2; a lógica real dos
// comandos entra nas Tarefas 3–6.

import { invoke } from "@tauri-apps/api/core";

export interface SampleNode {
  id: string;
  name: string;
  measurementCount: number;
}

export interface ProjectTree {
  applicationIdOk: boolean;
  integrityOk: boolean;
  samples: SampleNode[];
}

/** Ponte fina para o núcleo Rust. Uma instância por aplicação. */
export const PlotFastHost = {
  /** Teste de ponte: deve devolver "pong". */
  ping(): Promise<string> {
    return invoke<string>("ping");
  },

  /** Abre e valida um .plotfast (WAL + application_id + integrity_check). */
  openProject(path: string): Promise<boolean> {
    return invoke<boolean>("open_project", { path });
  },

  /** Árvore do explorador (só metadados). Pendente da Tarefa 4. */
  projectTree(path: string): Promise<ProjectTree> {
    return invoke<ProjectTree>("project_tree", { path });
  },

  /** Alteração pequena em transação (salvamento incremental). Tarefa 5. */
  applyChange(path: string): Promise<void> {
    return invoke<void>("apply_change", { path });
  },

  /** Reabre após kill e relata o que foi recuperado. Tarefa 6. */
  reopenAndReport(path: string): Promise<string> {
    return invoke<string>("reopen_and_report", { path });
  },
};
