import { decodeDatasetChunk, type MeasurementNode, type PlotFastHost, type ProjectHandle } from "@plotfast/core";
import { FitError, prepareFitRequest, type FitDataBlock, type FitExecutionResult, type FitModelId, type FitParameterRequest, type FitWeights, type PreparedFitRequest, FIT_DEFAULT_OPTIONS } from "@plotfast/fit";

/** Loads the selected dataset columns, compacts the explicit mask, and delegates to the public fit contract/Host. */
export class FitExecutor {
  constructor(private readonly host: PlotFastHost) {}

  async loadBlock(handle: ProjectHandle, measurement: MeasurementNode, weights: FitWeights, signal?: AbortSignal): Promise<FitDataBlock> {
    const datasetId = measurement.datasetId;
    const columns = measurement.columns;
    if (!datasetId || !columns) throw new FitError("invalid-data", "O dataset não tem colunas disponíveis.");
    const xColumn = columns.find((column) => column.role === "x");
    const yColumn = columns.find((column) => column.role === "y");
    const sigmaColumn = columns.find((column) => column.role === "yError");
    if (!xColumn || !yColumn) throw new FitError("invalid-data", "Designe as colunas X e Y na Tabela antes do ajuste.");
    if (weights === "sigma" && !sigmaColumn) throw new FitError("invalid-data", "Ponderação sigma exige uma coluna designada como erro de Y.");
    const [counts, edits] = await Promise.all([this.host.datasetChunkRowCounts(handle, datasetId), this.host.datasetCellEdits(handle, datasetId)]);
    const excludedRows = new Set(edits.filter((edit) => edit.columnId === "__included__" && edit.to === "false")
      .map((edit) => `${edit.chunkIndex}:${edit.rowIndex}`));
    const xValues: number[] = [], yValues: number[] = [], sigmaValues: number[] = [], include: number[] = [];
    const xIndex = columns.indexOf(xColumn), yIndex = columns.indexOf(yColumn), sigmaIndex = sigmaColumn ? columns.indexOf(sigmaColumn) : -1;
    for (let chunkIndex = 0; chunkIndex < counts.length; chunkIndex++) {
      if (signal?.aborted) throw new FitError("cancelled", "Ajuste cancelado pelo usuário.");
      const decoded = decodeDatasetChunk(await this.host.readChunk(handle, datasetId, chunkIndex), columns);
      for (let row = 0; row < decoded.rowCount; row++) {
        const x = Number(decoded.columns[xIndex]?.[row]), y = Number(decoded.columns[yIndex]?.[row]);
        const sigma = sigmaIndex >= 0 ? Number(decoded.columns[sigmaIndex]?.[row]) : Number.NaN;
        const masked = excludedRows.has(`${chunkIndex}:${row}`);
        xValues.push(x); yValues.push(y); sigmaValues.push(sigma);
        include.push(masked || !Number.isFinite(x) || !Number.isFinite(y) || (weights === "sigma" && (!Number.isFinite(sigma) || sigma <= 0)) ? 0 : 1);
      }
    }
    return { dataset: datasetId, x: Float64Array.from(xValues), y: Float64Array.from(yValues), include: Uint8Array.from(include), ...(weights === "sigma" ? { sigma: Float64Array.from(sigmaValues) } : {}) };
  }

  prepare(block: FitDataBlock, model: FitModelId, weights: FitWeights, params: readonly FitParameterRequest[]): PreparedFitRequest {
    return prepareFitRequest({ model: { id: model, version: "1.0.0" }, blocks: [block], params, weights, engine: "auto", options: FIT_DEFAULT_OPTIONS });
  }

  execute(request: PreparedFitRequest, options: { signal?: AbortSignal; onProgress?: (fraction: number) => void } = {}): Promise<FitExecutionResult> {
    return this.host.executeFit(request, options);
  }
}
