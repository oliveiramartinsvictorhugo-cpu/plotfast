import type { FormulaDiagnostic } from "@plotfast/core";

export interface FormulaWorkerInput { values: Float64Array; unit: string | null; revision: number }
export interface FormulaWorkerResult { values: Float64Array; diagnostics: FormulaDiagnostic[]; revision: number }

export class FormulaCancelledError extends Error {
  constructor() { super("Cálculo cancelado ou obsoleto."); this.name = "FormulaCancelledError"; }
}

export class FormulaWorkerClient {
  private worker: Worker | null = null;
  private rejectActive: ((reason: Error) => void) | null = null;
  private nextId = 1;

  run(expression: string, columns: Readonly<Record<string, FormulaWorkerInput>>, rowCount: number, revision: number): Promise<FormulaWorkerResult> {
    this.cancel();
    const worker = new Worker(new URL("./formula.worker.ts", import.meta.url), { type: "module", name: "plotfast-formula" });
    this.worker = worker;
    const id = this.nextId++;
    const inputColumns: Record<string, FormulaWorkerInput> = Object.create(null) as Record<string, FormulaWorkerInput>;
    const transfer: Transferable[] = [];
    for (const [name, column] of Object.entries(columns)) {
      // The editor owns these freshly built arrays; transferring avoids a second dataset-sized copy.
      const values = column.values; inputColumns[name] = { ...column, values }; transfer.push(values.buffer);
    }
    return new Promise((resolve, reject) => {
      this.rejectActive = reject;
      worker.onerror = (event) => { this.clear(worker); reject(new Error(event.message || "Falha no Worker de fórmulas.")); };
      worker.onmessage = (event: MessageEvent<{ id: number; revision: number; values?: Float64Array; diagnostics?: FormulaDiagnostic[]; error?: string; position?: number }>) => {
        const response = event.data;
        if (response.id !== id || response.revision !== revision) { this.clear(worker); reject(new FormulaCancelledError()); return; }
        this.clear(worker);
        if (response.error !== undefined) { const error = new Error(response.error) as Error & { position?: number }; error.position = response.position; reject(error); return; }
        if (response.values === undefined) { reject(new Error("Resposta vazia do Worker de fórmulas.")); return; }
        resolve({ values: response.values, diagnostics: response.diagnostics ?? [], revision });
      };
      worker.postMessage({ id, revision, expression, rowCount, columns: inputColumns }, transfer);
    });
  }

  cancel(): void {
    if (this.worker === null) return;
    this.worker.terminate(); this.worker = null;
    this.rejectActive?.(new FormulaCancelledError()); this.rejectActive = null;
  }

  private clear(worker: Worker): void {
    worker.terminate();
    if (this.worker === worker) { this.worker = null; this.rejectActive = null; }
  }
}
