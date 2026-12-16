import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = dirname(fileURLToPath(import.meta.url));
const parameterNames = {
  linear: ['intercept', 'slope'],
  gaussian: ['baseline', 'amplitude', 'center', 'sigma'],
  exponential: ['offset', 'amplitude', 'tau'],
};

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function validateCase(value, filename) {
  const label = filename;
  assert(value && typeof value === 'object' && !Array.isArray(value), `${label}: esperado objeto`);
  assert(value.schemaVersion === 1, `${label}: schemaVersion deve ser 1`);
  assert(typeof value.id === 'string' && value.id.length > 0, `${label}: id ausente`);
  assert(Object.hasOwn(parameterNames, value.model), `${label}: modelo desconhecido`);
  assert(value.modelVersion === '1.0.0', `${label}: modelVersion incompatível`);
  const names = parameterNames[value.model];
  const input = value.input;
  assert(input && Array.isArray(input.x) && Array.isArray(input.y), `${label}: input.x/y ausentes`);
  assert(input.x.length === input.y.length && input.x.length >= names.length, `${label}: dimensões insuficientes/incompatíveis`);
  assert(input.x.every(Number.isFinite) && input.y.every(Number.isFinite), `${label}: dados devem ser finitos`);
  assert(Array.isArray(input.include) && input.include.length === input.x.length, `${label}: include incompatível`);
  assert(input.include.every((flag) => flag === 0 || flag === 1), `${label}: include aceita apenas 0/1`);
  assert(input.include.filter(Boolean).length >= names.length, `${label}: pontos incluídos insuficientes`);
  assert(input.weightMode === 'none', `${label}: esta versão do schema requer weightMode none`);
  assert(input.initial && names.every((name) => Number.isFinite(input.initial[name])), `${label}: parâmetros iniciais incompletos`);
  const expected = value.expected;
  assert(expected?.status === 'converged', `${label}: status esperado deve ser converged`);
  assert(Array.isArray(expected.params) && expected.params.length === names.length, `${label}: parâmetros esperados incompatíveis`);
  expected.params.forEach((param, index) => {
    assert(param.name === names[index] && Number.isFinite(param.value), `${label}: parâmetro ${index} fora da ordem/ inválido`);
  });
  assert(Number.isFinite(expected.cost) && Number.isFinite(expected.rss), `${label}: cost/rss esperados devem ser finitos`);
  for (const metric of ['params', 'cost', 'rss']) {
    const tolerance = value.tolerance?.[metric];
    assert(Number.isFinite(tolerance?.abs) && tolerance.abs >= 0, `${label}: tolerância absoluta inválida para ${metric}`);
    assert(Number.isFinite(tolerance?.rel) && tolerance.rel >= 0, `${label}: tolerância relativa inválida para ${metric}`);
  }
  assert(typeof value.basis?.equation === 'string' && value.basis.equation.length > 0, `${label}: equação/base ausente`);
  assert(value.basis.truth && names.every((name) => Number.isFinite(value.basis.truth[name])), `${label}: verdade analítica incompleta`);
  assert(typeof value.basis.toleranceRationale === 'string' && value.basis.toleranceRationale.length > 0, `${label}: justificativa de tolerância ausente`);
  assert(value.basis.oracle?.kind === 'analytic-closed-form' && typeof value.basis.oracle.version === 'string', `${label}: oráculo analítico ausente`);
  const truth = value.basis.truth;
  const formula = {
    linear: (x) => truth.intercept + truth.slope * x,
    gaussian: (x) => truth.baseline + truth.amplitude * Math.exp(-0.5 * ((x - truth.center) / truth.sigma) ** 2),
    exponential: (x) => truth.offset + truth.amplitude * Math.exp(-x / truth.tau),
  }[value.model];
  input.y.forEach((observed, index) => {
    const analytic = formula(input.x[index]);
    assert(Math.abs(observed - analytic) <= 1e-14 * Math.max(1, Math.abs(analytic)), `${label}: y[${index}] não corresponde à equação declarada`);
  });
  expected.params.forEach((param) => {
    assert(param.value === truth[param.name], `${label}: esperado.${param.name} diverge de basis.truth`);
  });
  assert(value.reviewedBy === '', `${label}: reviewedBy deve permanecer vazio até revisão de domínio`);
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

function compareCase(testCase, result, filename) {
  const differences = [];
  const checkValue = (path, actual, expected, tolerance) => {
    if (!Number.isFinite(actual)) {
      differences.push(`${path}: resultado não finito (${actual})`);
      return;
    }
    const allowed = tolerance.abs + tolerance.rel * Math.abs(expected);
    if (Math.abs(actual - expected) > allowed) {
      differences.push(`${path}: esperado ${expected}, observado ${actual}, tolerância ${allowed}`);
    }
  };
  if (result.status !== testCase.expected.status) differences.push(`status: esperado ${testCase.expected.status}, observado ${result.status}`);
  if (!Array.isArray(result.params) || result.params.length !== testCase.expected.params.length) {
    differences.push(`params: esperados ${testCase.expected.params.length}, observados ${Array.isArray(result.params) ? result.params.length : 'formato inválido'}`);
  } else {
    testCase.expected.params.forEach((expected, index) => {
      const actual = result.params[index];
      if (actual?.name !== expected.name) differences.push(`params[${index}].name: esperado ${expected.name}, observado ${actual?.name}`);
      checkValue(`params.${expected.name}`, actual?.value, expected.value, testCase.tolerance.params);
    });
  }
  for (const metric of ['cost', 'rss']) checkValue(metric, result[metric], testCase.expected[metric], testCase.tolerance[metric]);
  if (differences.length) {
    process.stderr.write(`${filename}: divergências\n${differences.map((item) => `  - ${item}`).join('\n')}\n`);
    return false;
  }
  process.stdout.write(`${filename}: resultado dentro das tolerâncias\n`);
  return true;
}

try {
  const args = process.argv.slice(2);
  if (args[0] === '--compare') {
    assert(args.length === 3, 'uso: node golden/fit/check.mjs --compare <caso.json> <resultado.json>');
    const casePath = resolve(args[1]);
    const resultPath = resolve(args[2]);
    const testCase = await readJson(casePath);
    validateCase(testCase, casePath);
    const result = await readJson(resultPath);
    process.exitCode = compareCase(testCase, result, testCase.id) ? 0 : 1;
  } else {
    assert(args.length === 0, 'uso: node golden/fit/check.mjs [--compare <caso.json> <resultado.json>]');
    const files = (await readdir(directory)).filter((name) => name.endsWith('.json')).sort();
    assert(files.length > 0, 'nenhuma fixture JSON encontrada');
    for (const name of files) validateCase(await readJson(join(directory, name)), name);
    process.stdout.write(`${files.length} fixtures válidas; nenhum valor esperado foi alterado.\n`);
  }
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 2;
}
