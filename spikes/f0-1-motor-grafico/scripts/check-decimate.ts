/**
 * Verificação da decimação min/max por coluna (tarefa 3 / spike 1b).
 * Roda via esbuild + node (ver README).
 */
import { decimateMinMax } from "../src/dense/decimate";
import { makeDenseDataset } from "../src/dense/denseSeries";

let failures = 0;
function assert(cond: boolean, msg: string): void {
  console.log(`${cond ? "  ok" : "FAIL"}  ${msg}`);
  if (!cond) failures++;
}

console.log("1) Correção: preserva extremos por coluna");
{
  // Dado em dente-de-serra: um pico fino isolado tem de sobreviver à decimação.
  const n = 10_000;
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = i / (n - 1);
    ys[i] = 0;
  }
  // Pico fino no meio (uma única amostra bem alta).
  const spikeIdx = Math.floor(n / 2);
  ys[spikeIdx] = 100;
  const spikeX = xs[spikeIdx];

  const columns = 800;
  const r = decimateMinMax({ xs, ys, xDomain: [0, 1], columns });

  // A coluna do pico deve registrar maxY = 100.
  const col = Math.min(columns - 1, Math.floor(spikeX * columns));
  assert(r.values[col * 2 + 1] === 100, "coluna do pico mantém o máximo (100)");

  // O máximo global decimado é 100 (o pico não sumiu).
  let gMax = -Infinity;
  for (let c = 0; c < columns; c++) if (r.filled[c]) gMax = Math.max(gMax, r.values[c * 2 + 1]);
  assert(gMax === 100, "máximo global preservado após decimação");
}

console.log("2) Janela (zoom): só as colunas da janela recebem dados");
{
  const n = 1000;
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = i / (n - 1);
    ys[i] = i;
  }
  const columns = 100;
  const r = decimateMinMax({ xs, ys, xDomain: [0.25, 0.75], columns });
  // minY da primeira coluna ~ valor em x=0.25 -> i≈250; maxY da última ~ i≈750.
  const firstFilled = r.filled[0] === 1;
  const lastFilled = r.filled[columns - 1] === 1;
  assert(firstFilled && lastFilled, "primeira e última coluna da janela preenchidas");
  assert(r.values[1] >= 240 && r.values[1] <= 260, `início da janela ≈ x=0.25 (y≈${r.values[1]})`);
}

console.log("3) Desempenho: 200 mil pontos (3 curvas) e 1 milhão (1 curva)");
{
  const ds = makeDenseDataset(); // ~200 mil em 3 curvas
  assert(ds.totalPoints >= 190_000, `dataset tem ~200 mil pontos (${ds.totalPoints})`);

  const columns = 1600;
  // Aquece.
  for (const c of ds.curves) decimateMinMax({ xs: c.xs, ys: c.ys, xDomain: ds.xDomain, columns });

  // Mede o lote das 3 curvas (um quadro de pan/zoom).
  const reps = 30;
  const batch: number[] = [];
  for (let r = 0; r < reps; r++) {
    const t0 = performance.now();
    for (const c of ds.curves) decimateMinMax({ xs: c.xs, ys: c.ys, xDomain: ds.xDomain, columns });
    batch.push(performance.now() - t0);
  }
  batch.sort((a, b) => a - b);
  const medBatch = batch[Math.floor(batch.length / 2)];
  console.log(`      mediana do lote (200k em 3 curvas): ${medBatch.toFixed(2)} ms`);
  assert(medBatch < 16, `lote de 200k decima em < 16 ms (mediana ${medBatch.toFixed(2)} ms)`);

  // 1 milhão de pontos numa curva (meta do spike 1b: <= 16 ms).
  const big = makeDenseDataset(1_000_000, 1).curves[0];
  for (let i = 0; i < 3; i++) decimateMinMax({ xs: big.xs, ys: big.ys, xDomain: [0, 1], columns });
  const single: number[] = [];
  for (let r = 0; r < reps; r++) {
    const t0 = performance.now();
    decimateMinMax({ xs: big.xs, ys: big.ys, xDomain: [0, 1], columns });
    single.push(performance.now() - t0);
  }
  single.sort((a, b) => a - b);
  const medSingle = single[Math.floor(single.length / 2)];
  console.log(`      mediana de 1 milhão (1 curva): ${medSingle.toFixed(2)} ms`);
  assert(medSingle < 16, `1 milhão decima em < 16 ms (mediana ${medSingle.toFixed(2)} ms)`);
}

console.log("");
if (failures === 0) {
  console.log("TODAS AS VERIFICAÇÕES PASSARAM");
  process.exit(0);
} else {
  console.error(`${failures} VERIFICAÇÃO(ÕES) FALHARAM`);
  process.exit(1);
}
