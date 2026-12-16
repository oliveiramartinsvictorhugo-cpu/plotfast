import { compileFormula, evaluateFormula, type FormulaColumnInput } from "@plotfast/core";

interface Request {
  id: number;
  revision: number;
  expression: string;
  rowCount: number;
  columns: Record<string, { values: Float64Array; unit: string | null; revision: number }>;
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = (event) => {
  const request = event.data;
  try {
    const compiled = compileFormula(request.expression);
    const columns: Record<string, FormulaColumnInput> = request.columns;
    const result = evaluateFormula(compiled, columns, request.rowCount);
    scope.postMessage({ id: request.id, revision: request.revision, values: result.values, diagnostics: result.diagnostics }, [result.values.buffer]);
  } catch (error) {
    const position = typeof error === "object" && error !== null && "position" in error
      ? (error as { position: number }).position : 0;
    scope.postMessage({ id: request.id, revision: request.revision, error: error instanceof Error ? error.message : String(error), position });
  }
};
