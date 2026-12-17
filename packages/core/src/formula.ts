/** Safe, versioned vector formula parser/evaluator. It never evaluates source text as JavaScript. */
export const FORMULA_VERSION = "formula-v1" as const;
export const FORMULA_NAN_SENTINEL = "#PF_FORMULA_NAN#" as const;
export const FORMULA_LIMITS = Object.freeze({ maxLength: 4096, maxDepth: 64, maxFunctions: 100, maxRows: 1_000_000 });

export type FormulaNode =
  | { kind: "number"; value: number; position: number }
  | { kind: "identifier"; name: string; position: number }
  | { kind: "unary"; op: "+" | "-" | "!"; value: FormulaNode; position: number }
  | { kind: "binary"; op: string; left: FormulaNode; right: FormulaNode; position: number }
  | { kind: "call"; name: string; args: FormulaNode[]; position: number };

export interface CompiledFormula {
  version: typeof FORMULA_VERSION;
  expression: string;
  ast: FormulaNode;
  dependencies: string[];
}

export interface FormulaDiagnostic { position: number; message: string; severity: "error" | "warning" }
export interface FormulaEvaluation { values: Float64Array; diagnostics: FormulaDiagnostic[] }
export interface FormulaColumnDefinition { id: string; expression: string; unit: string | null; mode: "automatic" | "manual" | "locked" }
export interface FormulaColumnInput { values: Float64Array; unit: string | null; revision: number }

const FUNCTIONS = new Set(["if", "abs", "sqrt", "exp", "ln", "log10", "sin", "cos", "tan", "asin", "acos", "atan", "sinh", "cosh", "tanh", "floor", "ceil", "round", "hypot", "atan2", "sum", "mean", "median", "sd", "min", "max", "count", "quantile", "shift", "diff", "cumsum", "rolling", "deriv", "integ", "interp", "smooth", "normalize"]);
const PRECEDENCE: Record<string, number> = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 3, "<=": 3, ">": 3, ">=": 3, "+": 4, "-": 4, "*": 5, "/": 5, "%": 5, "^": 6 };

interface Token { kind: "number" | "identifier" | "operator" | "eof"; value: string; position: number }

export class FormulaSyntaxError extends Error {
  constructor(message: string, readonly position: number) { super(message); this.name = "FormulaSyntaxError"; }
}

function tokenize(source: string): Token[] {
  if (source.length === 0 || source.length > FORMULA_LIMITS.maxLength) throw new FormulaSyntaxError("A fórmula está vazia ou excede 4096 caracteres.", 0);
  const tokens: Token[] = []; let i = 0;
  while (i < source.length) {
    if (/\s/.test(source[i]!)) { i += 1; continue; }
    const start = i;
    const number = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(source.slice(i));
    if (number) { tokens.push({ kind: "number", value: number[0], position: start }); i += number[0].length; continue; }
    const identifier = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(i));
    if (identifier) { tokens.push({ kind: "identifier", value: identifier[0], position: start }); i += identifier[0].length; continue; }
    const operator = /^(?:&&|\|\||==|!=|<=|>=|[+\-*/%^<>()!,])/.exec(source.slice(i));
    if (operator) { tokens.push({ kind: "operator", value: operator[0], position: start }); i += operator[0].length; continue; }
    throw new FormulaSyntaxError("Token não permitido.", start);
  }
  tokens.push({ kind: "eof", value: "", position: source.length }); return tokens;
}

export function compileFormula(expression: string): CompiledFormula {
  const tokens = tokenize(expression); let cursor = 0; let functionCount = 0; let depth = 0;
  const current = (): Token => tokens[cursor]!;
  const consume = (value?: string): Token => {
    const token = current();
    if (value !== undefined && token.value !== value) throw new FormulaSyntaxError(`Esperado '${value}'.`, token.position);
    cursor += 1; return token;
  };
  const primary = (): FormulaNode => {
    depth += 1;
    if (depth > FORMULA_LIMITS.maxDepth) throw new FormulaSyntaxError("Profundidade máxima da expressão excedida.", current().position);
    const token = current(); let node: FormulaNode;
    if (token.kind === "operator" && ["+", "-", "!"].includes(token.value)) {
      consume(); node = { kind: "unary", op: token.value as "+" | "-" | "!", value: expressionAt(6), position: token.position };
    } else if (token.kind === "number") {
      consume(); const value = Number(token.value);
      if (!Number.isFinite(value)) throw new FormulaSyntaxError("Literal numérico não finito.", token.position);
      node = { kind: "number", value, position: token.position };
    } else if (token.kind === "identifier") {
      consume();
      if (current().value === "(") {
        if (token.value === "col") {
          consume("(");
          const column = current();
          if (column.kind !== "identifier") throw new FormulaSyntaxError("col() exige o nome curto de uma coluna.", column.position);
          consume(); consume(")");
          node = { kind: "identifier", name: column.value, position: token.position };
          depth -= 1; return node;
        }
        if (!FUNCTIONS.has(token.value)) throw new FormulaSyntaxError(`Função desconhecida: ${token.value}.`, token.position);
        functionCount += 1;
        if (functionCount > FORMULA_LIMITS.maxFunctions) throw new FormulaSyntaxError("Quantidade máxima de funções excedida.", token.position);
        consume("("); const args: FormulaNode[] = [];
        if (current().value !== ")") { do { args.push(expressionAt(0)); if (current().value !== ",") break; consume(","); } while (true); }
        consume(")"); node = { kind: "call", name: token.value, args, position: token.position };
      } else node = { kind: "identifier", name: token.value, position: token.position };
    } else if (token.value === "(") { consume("("); node = expressionAt(0); consume(")"); }
    else throw new FormulaSyntaxError("Esperado número, coluna ou expressão entre parênteses.", token.position);
    depth -= 1; return node;
  };
  function expressionAt(minimum: number): FormulaNode {
    let left = primary();
    while (current().kind === "operator" && (PRECEDENCE[current().value] ?? -1) >= minimum) {
      const op = consume(); const precedence = PRECEDENCE[op.value]!;
      const right = expressionAt(precedence + (op.value === "^" ? 0 : 1));
      left = { kind: "binary", op: op.value, left, right, position: op.position };
    }
    return left;
  }
  const ast = expressionAt(0);
  if (current().kind !== "eof") throw new FormulaSyntaxError("Token inesperado após a expressão.", current().position);
  const deps = new Set<string>(); collectDependencies(ast, deps);
  return { version: FORMULA_VERSION, expression, ast, dependencies: [...deps].sort() };
}

function collectDependencies(node: FormulaNode, output: Set<string>): void {
  if (node.kind === "identifier") { if (node.name !== "i" && node.name !== "n" && node.name !== "nan") output.add(node.name); }
  else if (node.kind === "unary") collectDependencies(node.value, output);
  else if (node.kind === "binary") { collectDependencies(node.left, output); collectDependencies(node.right, output); }
  else if (node.kind === "call") node.args.forEach((arg) => collectDependencies(arg, output));
}

type Value = number | Float64Array;
function isVector(value: Value): value is Float64Array { return value instanceof Float64Array; }
function lengthOf(value: Value): number { return isVector(value) ? value.length : 1; }
function at(value: Value, index: number): number { return isVector(value) ? value[index] ?? Number.NaN : value; }
function broadcast(a: Value, b: Value, fn: (left: number, right: number) => number): Value {
  if (!isVector(a) && !isVector(b)) return fn(a, b);
  const length = Math.max(lengthOf(a), lengthOf(b));
  if (lengthOf(a) !== 1 && lengthOf(a) !== length || lengthOf(b) !== 1 && lengthOf(b) !== length) throw new Error("Comprimentos vetoriais incompatíveis.");
  const output = new Float64Array(length); for (let i = 0; i < length; i += 1) output[i] = fn(at(a, i), at(b, i)); return output;
}
const truth = (value: number): boolean => Number.isFinite(value) && value !== 0;
function mapValue(value: Value, fn: (number: number) => number): Value { return isVector(value) ? Float64Array.from(value, fn) : fn(value); }

export function evaluateFormula(compiled: CompiledFormula | string, columns: Readonly<Record<string, FormulaColumnInput | Float64Array>>, rowCount: number, indexOffset = 0): FormulaEvaluation {
  const formula = typeof compiled === "string" ? compileFormula(compiled) : compiled;
  if (!Number.isSafeInteger(rowCount) || rowCount < 0 || rowCount > FORMULA_LIMITS.maxRows) throw new Error("Quantidade de linhas fora dos limites da fórmula.");
  const diagnostics: FormulaDiagnostic[] = [];
  for (const dependency of formula.dependencies) if (!Object.hasOwn(columns, dependency)) throw new FormulaSyntaxError(`Coluna desconhecida: ${dependency}.`, findDependencyNode(formula.ast, dependency)?.position ?? 0);
  const evalNode = (node: FormulaNode): Value => {
    if (node.kind === "number") return node.value;
    if (node.kind === "identifier") {
      if (node.name === "nan") return Number.NaN;
      if (node.name === "n") return rowCount;
      if (node.name === "i") return Float64Array.from({ length: rowCount }, (_, index) => index + indexOffset + 1);
      const column = columns[node.name]!;
      const values = column instanceof Float64Array ? column : column.values;
      if (values.length !== rowCount) throw new Error(`Coluna ${node.name} possui comprimento incompatível.`);
      return values;
    }
    if (node.kind === "unary") {
      const value = evalNode(node.value);
      if (node.op === "+") return value;
      if (node.op === "-") return mapValue(value, (item) => -item);
      return mapValue(value, (item) => Number.isFinite(item) ? Number(!truth(item)) : Number.NaN);
    }
    if (node.kind === "binary") {
      const left = evalNode(node.left); const right = evalNode(node.right);
      const operations: Record<string, (a: number, b: number) => number> = {
        "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b,
        "/": (a, b) => b === 0 ? Number.NaN : a / b, "%": (a, b) => b === 0 ? Number.NaN : a % b,
        "^": (a, b) => a ** b,
        "==": (a, b) => Number.isFinite(a) && Number.isFinite(b) ? Number(a === b) : Number.NaN,
        "!=": (a, b) => Number.isFinite(a) && Number.isFinite(b) ? Number(a !== b) : Number.NaN,
        "<": (a, b) => Number.isFinite(a) && Number.isFinite(b) ? Number(a < b) : Number.NaN,
        "<=": (a, b) => Number.isFinite(a) && Number.isFinite(b) ? Number(a <= b) : Number.NaN,
        ">": (a, b) => Number.isFinite(a) && Number.isFinite(b) ? Number(a > b) : Number.NaN,
        ">=": (a, b) => Number.isFinite(a) && Number.isFinite(b) ? Number(a >= b) : Number.NaN,
        "&&": (a, b) => Number.isFinite(a) && Number.isFinite(b) ? Number(truth(a) && truth(b)) : Number.NaN,
        "||": (a, b) => Number.isFinite(a) && Number.isFinite(b) ? Number(truth(a) || truth(b)) : Number.NaN,
      };
      const operation = operations[node.op]; if (operation === undefined) throw new Error("Operador não suportado.");
      return broadcast(left, right, operation);
    }
    return evaluateCall(node.name, node.args.map(evalNode), rowCount, node.position, diagnostics);
  };
  const value = evalNode(formula.ast);
  const values = isVector(value) ? value : Float64Array.from({ length: rowCount }, () => value);
  const unknownCount = values.reduce((count, item) => count + (Number.isFinite(item) ? 0 : 1), 0);
  if (unknownCount > 0) diagnostics.push({ position: formula.ast.position, message: `${unknownCount} resultado(s) desconhecido(s) por dado ausente ou domínio inválido.`, severity: "warning" });
  return { values, diagnostics };
}

function evaluateCall(name: string, args: Value[], rowCount: number, position: number, diagnostics: FormulaDiagnostic[]): Value {
  const arity: Record<string, [number, number]> = { if: [3, 3], round: [1, 2], hypot: [2, 2], atan2: [2, 2], quantile: [2, 2], shift: [2, 2], diff: [1, 1], rolling: [2, 2], deriv: [2, 2], integ: [2, 2], interp: [3, 3], smooth: [2, 2], normalize: [1, 1] };
  const expected = arity[name] ?? [1, 1];
  if (args.length < expected[0] || args.length > expected[1]) throw new FormulaSyntaxError(`Número incorreto de argumentos para ${name}.`, position);
  const unary: Record<string, (value: number) => number> = { abs: Math.abs, sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, log10: Math.log10, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, floor: Math.floor, ceil: Math.ceil };
  if (unary[name]) return mapValue(args[0]!, unary[name]!);
  if (name === "round") return mapValue(args[0]!, (x) => { const places = args[1] === undefined ? 0 : at(args[1], 0); const factor = 10 ** places; return Math.round(x * factor) / factor; });
  if (["hypot", "atan2"].includes(name)) return broadcast(args[0]!, args[1]!, name === "hypot" ? Math.hypot : (a, b) => Math.atan2(a, b));
  if (name === "if") {
    const condition = args[0]!, yes = args[1]!, no = args[2]!;
    const length = Math.max(lengthOf(condition), lengthOf(yes), lengthOf(no));
    if ([condition, yes, no].some((value) => lengthOf(value) !== 1 && lengthOf(value) !== length)) throw new Error("Comprimentos vetoriais incompatíveis em if().");
    const output = new Float64Array(length);
    for (let index = 0; index < length; index += 1) { const test = at(condition, index); output[index] = !Number.isFinite(test) ? Number.NaN : (truth(test) ? at(yes, index) : at(no, index)); }
    return output;
  }
  const first = args[0]!;
  const vector = isVector(first) ? first : Float64Array.from({ length: rowCount }, () => first);
  const finite = [...vector].filter(Number.isFinite);
  const aggregate = (operation: string): number => {
    if (operation === "count") return finite.length;
    if (finite.length === 0) return Number.NaN;
    if (operation === "sum") return finite.reduce((a, b) => a + b, 0);
    if (operation === "mean") return finite.reduce((a, b) => a + b, 0) / finite.length;
    if (operation === "min") return finite.reduce((a, b) => Math.min(a, b), Number.POSITIVE_INFINITY);
    if (operation === "max") return finite.reduce((a, b) => Math.max(a, b), Number.NEGATIVE_INFINITY);
    const sorted = finite.sort((a, b) => a - b);
    if (operation === "median") return quantile(sorted, 0.5);
    // Quantiles use linear interpolation at rank (n - 1) * p; sd is sample SD (n - 1).
    if (operation === "quantile") return quantile(sorted, at(args[1]!, 0));
    if (operation === "sd") { if (sorted.length < 2) return Number.NaN; const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length; return Math.sqrt(sorted.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (sorted.length - 1)); }
    return Number.NaN;
  };
  if (["sum", "mean", "median", "sd", "min", "max", "count", "quantile"].includes(name)) return aggregate(name);
  if (name === "shift") { const shift = Math.trunc(at(args[1]!, 0)); const out = new Float64Array(rowCount); out.fill(Number.NaN); for (let i = 0; i < rowCount; i += 1) if (i - shift >= 0 && i - shift < vector.length) out[i] = vector[i - shift]!; return out; }
  if (name === "diff") { const out = new Float64Array(rowCount); out.fill(Number.NaN); for (let i = 1; i < rowCount; i += 1) out[i] = vector[i]! - vector[i - 1]!; return out; }
  if (name === "cumsum") { const out = new Float64Array(rowCount); let sum = 0; for (let i = 0; i < rowCount; i += 1) { const x = vector[i]!; if (Number.isFinite(x)) sum += x; out[i] = Number.isFinite(x) ? sum : Number.NaN; } return out; }
  // rolling/smooth use a trailing window ending at the current row and ignore missing values.
  if (name === "rolling" || name === "smooth") { const size = Math.trunc(at(args[1]!, 0)); checkWindow(size, position); const out = new Float64Array(rowCount); let sum = 0, count = 0; for (let i = 0; i < rowCount; i += 1) { const incoming = vector[i]!; if (Number.isFinite(incoming)) { sum += incoming; count += 1; } const leavingIndex = i - size; if (leavingIndex >= 0 && Number.isFinite(vector[leavingIndex]!)) { sum -= vector[leavingIndex]!; count -= 1; } out[i] = count > 0 ? sum / count : Number.NaN; } return out; }
  if (name === "deriv" || name === "integ") {
    const x = isVector(args[1]!) ? args[1]! : Float64Array.from({ length: rowCount }, (_, i) => i + 1);
    if (x.length !== vector.length) throw new Error("Vetores de derivada/integração incompatíveis.");
    const out = new Float64Array(rowCount); out.fill(Number.NaN);
    if (name === "deriv") { for (let i = 1; i < rowCount - 1; i += 1) out[i] = (vector[i + 1]! - vector[i - 1]!) / (x[i + 1]! - x[i - 1]!); if (rowCount > 1) { out[0] = (vector[1]! - vector[0]!) / (x[1]! - x[0]!); out[rowCount - 1] = (vector[rowCount - 1]! - vector[rowCount - 2]!) / (x[rowCount - 1]! - x[rowCount - 2]!); } }
    else { let sum = 0; out[0] = 0; for (let i = 1; i < rowCount; i += 1) { sum += ((vector[i - 1]! + vector[i]!) / 2) * (x[i]! - x[i - 1]!); out[i] = sum; } }
    return out;
  }
  if (name === "interp") { if (!isVector(args[0]!) || !isVector(args[1]!) || !isVector(args[2]!)) throw new Error("interp requer três colunas vetoriais."); const x = args[0], y = args[1], query = args[2]; const out = new Float64Array(rowCount); out.fill(Number.NaN); if (x.length !== y.length || query.length !== rowCount) throw new Error("Vetores de interpolação incompatíveis."); for (let index = 1; index < x.length; index += 1) if (x[index]! < x[index - 1]!) throw new Error("interp requer X em ordem crescente."); for (let row = 0; row < rowCount; row += 1) { const q = query[row]!; if (x.length > 0 && q === x[0]) { out[row] = y[0]!; continue; } if (x.length > 0 && q === x[x.length - 1]) { out[row] = y[y.length - 1]!; continue; } let lo = 0, hi = x.length - 1; while (lo < hi) { const mid = Math.floor((lo + hi) / 2); if (x[mid]! < q) lo = mid + 1; else hi = mid; } const upper = lo; if (upper > 0 && upper < x.length && q >= x[upper - 1]! && q <= x[upper]!) out[row] = y[upper - 1]! + (q - x[upper - 1]!) * (y[upper]! - y[upper - 1]!) / (x[upper]! - x[upper - 1]!); } return out; }
  if (name === "normalize") { if (!finite.length) return new Float64Array(rowCount).fill(Number.NaN); const lo = finite.reduce((a, b) => Math.min(a, b), Number.POSITIVE_INFINITY), hi = finite.reduce((a, b) => Math.max(a, b), Number.NEGATIVE_INFINITY); return mapValue(vector, (value) => hi === lo ? Number.NaN : (value - lo) / (hi - lo)); }
  diagnostics.push({ position, message: `Função ${name} não suportada.`, severity: "error" }); return new Float64Array(rowCount).fill(Number.NaN);
}

function quantile(sorted: number[], probability: number): number { if (probability < 0 || probability > 1 || sorted.length === 0) return Number.NaN; const position = (sorted.length - 1) * probability; const lower = Math.floor(position); return sorted[lower]! + (sorted[Math.ceil(position)]! - sorted[lower]!) * (position - lower); }
function checkWindow(size: number, position: number): void { if (!Number.isSafeInteger(size) || size < 1 || size > 10_000) throw new FormulaSyntaxError("Janela deve ser um inteiro entre 1 e 10.000.", position); }
function findDependencyNode(node: FormulaNode, name: string): FormulaNode | undefined { if (node.kind === "identifier") return node.name === name ? node : undefined; if (node.kind === "unary") return findDependencyNode(node.value, name); if (node.kind === "binary") return findDependencyNode(node.left, name) ?? findDependencyNode(node.right, name); if (node.kind === "call") return node.args.map((arg) => findDependencyNode(arg, name)).find(Boolean); return undefined; }

export function formulaOrder(definitions: readonly FormulaColumnDefinition[]): FormulaColumnDefinition[] {
  const byId = new Map(definitions.map((definition) => [definition.id, definition])); const state = new Map<string, 0 | 1 | 2>(); const output: FormulaColumnDefinition[] = [];
  const visit = (id: string): void => {
    const current = state.get(id) ?? 0; if (current === 1) throw new Error(`Ciclo de fórmula detectado em ${id}.`); if (current === 2) return;
    state.set(id, 1); const compiled = compileFormula(byId.get(id)!.expression);
    for (const dependency of compiled.dependencies) if (byId.has(dependency)) visit(dependency);
    state.set(id, 2); output.push(byId.get(id)!);
  };
  for (const definition of definitions) visit(definition.id);
  return output;
}

export function evaluateFormulaGraph(
  definitions: readonly FormulaColumnDefinition[],
  sourceColumns: Readonly<Record<string, FormulaColumnInput | Float64Array>>,
  rowCount: number,
  changedColumns: readonly string[] = [],
  previousResults: Readonly<Record<string, Float64Array>> = {},
): { results: Record<string, Float64Array>; recalculated: string[] } {
  const ordered = formulaOrder(definitions);
  const available: Record<string, FormulaColumnInput | Float64Array> = { ...sourceColumns };
  const results: Record<string, Float64Array> = {};
  const changed = new Set(changedColumns);
  const recalculated: string[] = [];
  for (const definition of ordered) {
    const compiled = compileFormula(definition.expression);
    const affected = changed.size === 0 || compiled.dependencies.some((dependency) => changed.has(dependency));
    if (definition.mode !== "automatic" || !affected) {
      const existing = previousResults[definition.id];
      if (existing !== undefined) { results[definition.id] = existing; available[definition.id] = { values: existing, unit: definition.unit, revision: 0 }; }
      continue;
    }
    const value = evaluateFormula(compiled, available, rowCount).values;
    results[definition.id] = value;
    available[definition.id] = { values: value, unit: definition.unit, revision: 0 };
    changed.add(definition.id); recalculated.push(definition.id);
  }
  return { results, recalculated };
}

export function formulaUnitWarning(compiled: CompiledFormula, units: Readonly<Record<string, string | null>>, outputUnit: string | null): string | null {
  const unitOf = (node: FormulaNode): string | null => {
    if (node.kind === "number") return null;
    if (node.kind === "identifier") return Object.hasOwn(units, node.name) ? units[node.name] ?? null : null;
    if (node.kind === "unary") return unitOf(node.value);
    if (node.kind === "binary") {
      const left = unitOf(node.left), right = unitOf(node.right);
      if (node.op === "+" || node.op === "-") return left === right ? left : null;
      if (node.op === "*") return [left, right].filter(Boolean).join("·") || null;
      if (node.op === "/") return left && right ? `${left}/${right}` : left ?? null;
      return null;
    }
    return node.args.length > 0 ? unitOf(node.args[0]!) : null;
  };
  const visit = (node: FormulaNode): string | null => {
    if (node.kind === "binary" && (node.op === "+" || node.op === "-")) {
      const left = unitOf(node.left), right = unitOf(node.right);
      if (left !== right) return `Unidades incompatíveis (${left ?? "sem unidade"} e ${right ?? "sem unidade"}); informe a unidade de saída.`;
    }
    if (node.kind === "unary") return visit(node.value);
    if (node.kind === "binary") return visit(node.left) ?? visit(node.right);
    if (node.kind === "call") for (const arg of node.args) { const warning = visit(arg); if (warning) return warning; }
    return null;
  };
  const warning = visit(compiled.ast);
  return outputUnit === null ? warning : null;
}
