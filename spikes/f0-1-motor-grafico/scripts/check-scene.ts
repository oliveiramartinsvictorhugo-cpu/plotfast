/**
 * Verificação numérica do SceneModel/quebra de eixo (não é parte do app).
 * Roda com: pnpm exec tsx scripts/check-scene.ts
 */
import { DRX_MAX_COUNTS, makeDrxFigureSpec } from "../src/scene/drxSample";
import { buildPiecewiseScale } from "../src/scene/piecewiseScale";
import { SceneModel } from "../src/scene/sceneModel";

let failures = 0;
function assert(cond: boolean, msg: string): void {
  if (cond) {
    console.log(`  ok  ${msg}`);
  } else {
    console.error(`FAIL  ${msg}`);
    failures++;
  }
}
function approx(a: number, b: number, tol = 1e-6): boolean {
  return Math.abs(a - b) <= tol;
}

console.log("1) Escala por partes básica (quebra y 2400..17000, position 0.72)");
{
  // Eixo y de 0..19500, pxStart=400 (base), pxEnd=0 (topo): pixels decrescem.
  const ps = buildPiecewiseScale({
    domain: [0, 19500],
    pxStart: 400,
    pxEnd: 0,
    pxPerMm: 4,
    breaks: [{ from: 2400, to: 17000, position: 0.72, gapMm: 1.5 }],
  });

  assert(ps.segments.length === 2, "dois trechos visíveis");
  assert(ps.boundaries.length === 1, "uma fronteira de quebra");
  assert(
    approx(ps.segments[0].domain[0], 0) && approx(ps.segments[0].domain[1], 2400),
    "trecho inferior cobre 0..2400",
  );
  assert(
    approx(ps.segments[1].domain[0], 17000) && approx(ps.segments[1].domain[1], 19500),
    "trecho superior cobre 17000..19500",
  );

  // Valor dentro da faixa removida -> null
  assert(ps.scale(10000) === null, "y=10000 (removido) mapeia para null");
  // Fronteiras mapeiam dentro dos trechos
  assert(ps.scale(2400) !== null, "y=2400 (fronteira inferior) é desenhável");
  assert(ps.scale(17000) !== null, "y=17000 (fronteira superior) é desenhável");

  // position 0.72: trecho inferior ocupa ~72% dos pixels úteis.
  const gapPx = 1.5 * 4;
  const usable = 400 - gapPx;
  const lowerPx = Math.abs(
    ps.segments[0].pixelRange[1] - ps.segments[0].pixelRange[0],
  );
  assert(
    approx(lowerPx, 0.72 * usable, 1e-3),
    `trecho inferior ocupa 72% dos pixels úteis (${lowerPx.toFixed(2)} vs ${(0.72 * usable).toFixed(2)})`,
  );
}

console.log("2) Degenera para escala única sem quebras");
{
  const ps = buildPiecewiseScale({
    domain: [0, 100],
    pxStart: 0,
    pxEnd: 200,
    pxPerMm: 4,
  });
  assert(ps.segments.length === 1, "trecho único");
  assert(approx(ps.scale(0)!, 0) && approx(ps.scale(100)!, 200), "mapeia extremos");
  assert(approx(ps.scale(50)!, 100), "mapeia o meio");
}

console.log("3) Rejeita quebras sobrepostas");
{
  let threw = false;
  try {
    buildPiecewiseScale({
      domain: [0, 100],
      pxStart: 0,
      pxEnd: 200,
      pxPerMm: 4,
      breaks: [
        { from: 10, to: 40 },
        { from: 30, to: 60 },
      ],
    });
  } catch {
    threw = true;
  }
  assert(threw, "lança erro em quebras sobrepostas");
}

console.log("4) SceneModel + prefixação de ids + máximo cortado");
{
  const scene = new SceneModel(makeDrxFigureSpec());

  assert(scene.svgId("clip-yseg-0") === "drx-demo-clip-yseg-0", "id prefixado com id da figura");
  assert(
    scene.svgRef("clip-yseg-0") === "url(#drx-demo-clip-yseg-0)",
    "referência url(#...) prefixada",
  );
  assert(scene.ySegments.length === 2, "cena tem dois trechos y");

  // O rótulo mostra o máximo REAL do difratograma (invariante: nunca um valor
  // deduzido/fixo). O pico nominal é 18475; com a linha de base e as caudas dos
  // vizinhos, o ápice real fica um pouco acima.
  const spec = makeDrxFigureSpec();
  const realMax = Math.round(
    Math.max(...spec.series.flatMap((s) => s.points.map((p) => p.y))),
  );
  const label = scene.cutMaxLabel(scene.yBoundaries[0]);
  assert(label === `máx. ${realMax}`, `rótulo do máximo cortado = máximo real ("${label}")`);
  assert(realMax >= DRX_MAX_COUNTS, `máximo real (${realMax}) >= pico nominal (${DRX_MAX_COUNTS})`);

  // Séries quebradas por trecho: o pico dominante (18475) vai no trecho superior,
  // os picos pequenos no inferior; logo há pelo menos dois sub-caminhos.
  const draw = scene.seriesDrawData();
  assert(draw.length === 1, "uma série");
  assert(draw[0].paths.length >= 2, "série quebrada em >= 2 caminhos (um por trecho)");

  const usedSegments = new Set(draw[0].paths.map((p) => p.ySegmentIndex));
  assert(usedSegments.has(0) && usedSegments.has(1), "desenha nos dois trechos y");
}

console.log("");
if (failures === 0) {
  console.log("TODAS AS VERIFICAÇÕES PASSARAM");
  process.exit(0);
} else {
  console.error(`${failures} VERIFICAÇÃO(ÕES) FALHARAM`);
  process.exit(1);
}
