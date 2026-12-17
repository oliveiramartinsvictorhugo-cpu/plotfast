// Modelo de dados .plotfast (lado TypeScript) — tipos que a interface usa.
//
// Espelham as entidades da Seção 5 do plano e o esquema de produção v1
// (design.md §4). São os DTOs que cruzam a ponte PlotFastHost; a persistência
// real (SQLite) vive no núcleo Rust (Tarefas 5–8). Nesta Tarefa 3, só o
// suficiente para a árvore de metadados e os comandos mínimos de prova (§6).

/** Identificador opaco de um projeto aberto (mapeado à conexão quente no núcleo). */
export type ProjectHandle = string;

export type TextEncoding = "utf-8" | "latin1";
export type TextDelimiter = "," | ";" | "\t";
export type DecimalSeparator = "." | ",";
export type DatasetColumnType = "numeric" | "text";
export type DatasetColumnRole = "unassigned" | "x" | "y" | "xError" | "yError" | "z" | "label" | "group" | "ignore";

/** Metadata only; array values stay in versioned binary dataset chunks. */
export interface DatasetColumn {
  id: string;
  nameShort: string;
  nameLong: string;
  unit: string | null;
  comment: string | null;
  role: DatasetColumnRole;
  dataType: DatasetColumnType;
  width?: number;
  storageIndex?: number;
    /** Derived table layout; raw chunks retain every imported column. */
    virtual?: boolean;
    hidden?: boolean;
    rowOrder?: number[];
    hiddenRows?: number[];
  formula?: string | null;
  formulaVersion?: "formula-v1" | null;
  formulaMode?: "automatic" | "manual" | "locked";
  formulaError?: string | null;
}

export interface TextImportOptions {
  encoding: TextEncoding;
  delimiter: TextDelimiter;
  decimalSeparator: DecimalSeparator;
  headerLine: number | null;
}

/** Small, JSON-safe metadata for an import; source and data blocks use raw IPC. */
export interface ImportTextDatasetCommand {
  kind: "ImportTextDataset";
  sessionId: string;
  rawFileId: string;
  datasetId: string;
  measurementId: string;
  sourceName: string;
  sha256: string;
  sizeBytes: number;
  options: TextImportOptions;
  columns: DatasetColumn[];
  nRows: number;
  nChunks: number;
}

/** A cell edit is addressed within a binary chunk, keeping row arrays off IPC. */
export interface DatasetCellEdit {
  chunkIndex: number;
  rowIndex: number;
  columnId: string;
  from: string | null;
  to: string | null;
}

export interface EditDatasetCellsCommand {
  kind: "EditDatasetCells";
  datasetId: string;
  edits: DatasetCellEdit[];
}

export interface ImportTextDatasetSession {
  command: ImportTextDatasetCommand;
  chunkSizes: number[];
}

export type ImportChunkStream = "raw" | "dataset";

/** Local file bytes normalized by the desktop/browser file-access adapter. */
export interface LocalTextImportFile {
  name: string;
  path: string | null;
  bytes: Uint8Array;
}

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
  /** Versioned tabular metadata for a generic imported dataset. */
  datasetRevision?: number | null;
  columns?: DatasetColumn[] | null;
  /** Null inclusion mask means every row is included. */
  hasInclusionMask?: boolean;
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
