// Modelo de dados .plotfast (lado TypeScript) — tipos que a interface usa.
//
// Espelham as entidades da Seção 5 do plano e o esquema de produção v1
// (design.md §4). São os DTOs que cruzam a ponte PlotFastHost; a persistência
// real (SQLite) vive no núcleo Rust (Tarefas 5–8). Nesta Tarefa 3, só o
// suficiente para a árvore de metadados e os comandos mínimos de prova (§6).

/** Identificador opaco de um projeto aberto (mapeado à conexão quente no núcleo). */
export type ProjectHandle = string;

/**
 * Nó de medição na árvore do explorador (só metadados; sem arrays).
 * Promovido de `spikes/f0-4-sqlite-200mb/src/projectHost.ts`.
 */
export interface MeasurementNode {
  id: string;
  technique: string;
  instrumentProfile: string | null;
  acquiredAt: string | null;
  datasetId: string | null;
  nRows: number | null;
  nChunks: number | null;
}

/** Nó de amostra na árvore (Seção 5: toda medição pertence a uma amostra…). */
export interface SampleNode {
  id: string;
  name: string;
  formula: string | null;
  measurements: MeasurementNode[];
}

/**
 * Árvore do explorador, só metadados (Seção 5). A técnica "Genérica" aceita
 * medição sem amostra, agrupada em "Dados avulsos" (Seção 11): essas medições
 * entram em `looseMeasurements`, fora de qualquer `SampleNode`.
 */
export interface ProjectTree {
  applicationIdOk: boolean;
  sampleCount: number;
  measurementCount: number;
  samples: SampleNode[];
  /** Medições sem amostra ("Dados avulsos", Seção 11). */
  looseMeasurements: MeasurementNode[];
}
