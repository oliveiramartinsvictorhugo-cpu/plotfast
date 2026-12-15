import type { JSX } from "react";
import type { ArimoFontSet } from "../text/fontMetrics";
import { ScientificText } from "../text/ScientificText";
import type { BreakBoundary } from "./piecewiseScale";
import type { SceneModel } from "./sceneModel";

/**
 * Saída SVG do `SceneModel` (tarefas 2 e 4).
 *
 * Desenha moldura, eixos, marcas, as séries recortadas por trecho e as marcas
 * inclinadas da quebra de eixo nas duas molduras, com o rótulo do máximo
 * cortado. Todo `id` interno do SVG é prefixado via `scene.svgId(...)`.
 *
 * Quando `fonts` (Arimo carregada) é fornecida, os rótulos de eixo e a
 * anotação de exemplo usam texto científico (`<sub>`/`<sup>`/`<i>`/`<b>`) com
 * largura medida no arquivo da fonte e a fonte embutida no SVG.
 */
export function SceneSvg({
  scene,
  fonts,
}: {
  scene: SceneModel;
  fonts?: ArimoFontSet | null;
}): JSX.Element {
  const { plot } = scene;
  const plotRight = plot.x + plot.width;
  const plotBottom = plot.y + plot.height;

  return (
    <svg
      width={scene.widthPx}
      height={scene.heightPx}
      viewBox={`0 0 ${scene.widthPx} ${scene.heightPx}`}
      style={{ background: "#ffffff", fontFamily: fonts ? "Arimo, sans-serif" : "sans-serif" }}
      role="img"
      aria-label={`Figura ${scene.spec.id}`}
    >
      <defs>
        {/* Fonte Arimo embutida (base64) para o texto sair igual na tela e na
            rasterização via resvg (tarefa 5). */}
        {fonts && <style>{fonts.fontFaceCss}</style>}

        {/* Um retângulo de recorte por trecho do eixo y, com id prefixado. */}
        {scene.ySegments.map((seg, i) => {
          const [pyA, pyB] = seg.pixelRange;
          const top = Math.min(pyA, pyB);
          const height = Math.abs(pyB - pyA);
          return (
            <clipPath key={i} id={scene.svgId(`clip-yseg-${i}`)}>
              <rect x={plot.x} y={top} width={plot.width} height={height} />
            </clipPath>
          );
        })}
      </defs>

      {/* Marcas de eixo y + rótulos */}
      {scene.yTicks().map((t, i) => (
        <g key={`yt-${i}`}>
          <line
            x1={plot.x - 4}
            y1={t.pixel}
            x2={plot.x}
            y2={t.pixel}
            stroke="#1a1a1a"
            strokeWidth={1}
          />
          <text
            x={plot.x - 7}
            y={t.pixel}
            textAnchor="end"
            dominantBaseline="central"
            fontSize={9}
            fill="#1a1a1a"
          >
            {t.label}
          </text>
        </g>
      ))}

      {/* Marcas de eixo x + rótulos */}
      {scene.xTicks().map((t, i) => (
        <g key={`xt-${i}`}>
          <line
            x1={t.pixel}
            y1={plotBottom}
            x2={t.pixel}
            y2={plotBottom + 4}
            stroke="#1a1a1a"
            strokeWidth={1}
          />
          <text
            x={t.pixel}
            y={plotBottom + 14}
            textAnchor="middle"
            fontSize={9}
            fill="#1a1a1a"
          >
            {t.label}
          </text>
        </g>
      ))}

      {/* Séries, recortadas pelo trecho y correspondente */}
      {scene.seriesDrawData().map((s) =>
        s.paths.map((p, i) => (
          <path
            key={`${s.spec.id}-${i}`}
            d={toPathD(p.pixels)}
            fill="none"
            stroke={s.spec.color}
            strokeWidth={1}
            clipPath={scene.svgRef(`clip-yseg-${p.ySegmentIndex}`)}
          />
        )),
      )}

      {/* Moldura */}
      <rect
        x={plot.x}
        y={plot.y}
        width={plot.width}
        height={plot.height}
        fill="none"
        stroke="#1a1a1a"
        strokeWidth={1}
      />

      {/* Marcas da quebra de eixo y (nas duas molduras) + máximo cortado */}
      {scene.yBoundaries.map((b, i) => (
        <BreakMarks
          key={`yb-${i}`}
          boundary={b}
          leftX={plot.x}
          rightX={plotRight}
          label={scene.cutMaxLabel(b)}
        />
      ))}

      {/* Rótulos dos eixos (texto científico quando a fonte está carregada) */}
      {fonts ? (
        <>
          <ScientificText
            markup={scene.spec.x.label}
            fonts={fonts}
            x={plot.x + plot.width / 2}
            y={scene.heightPx - 3}
            fontSizePx={10}
            anchor="middle"
          />
          <ScientificText
            markup={scene.spec.y.label}
            fonts={fonts}
            x={10}
            y={plot.y + plot.height / 2}
            fontSizePx={10}
            anchor="middle"
            rotateDeg={-90}
          />
          {/* Anotação de exemplo com sub, sup, itálico e negrito. */}
          <ScientificText
            markup="<b>CuKα</b>: Fe<sub>2</sub>O<sub>3</sub>, 2θ<sup>2</sup>, cm<sup>-1</sup>"
            fonts={fonts}
            x={plot.x + plot.width - 4}
            y={plot.y + 12}
            fontSizePx={10}
            anchor="end"
          />
        </>
      ) : (
        <>
          <text
            x={plot.x + plot.width / 2}
            y={scene.heightPx - 3}
            textAnchor="middle"
            fontSize={10}
            fill="#1a1a1a"
          >
            {scene.spec.x.label.replace(/<[^>]+>/g, "")}
          </text>
          <text
            x={10}
            y={plot.y + plot.height / 2}
            textAnchor="middle"
            fontSize={10}
            fill="#1a1a1a"
            transform={`rotate(-90 10 ${plot.y + plot.height / 2})`}
          >
            {scene.spec.y.label.replace(/<[^>]+>/g, "")}
          </text>
        </>
      )}
    </svg>
  );
}

/** Marca inclinada (slash) em ambas as molduras de uma fronteira de quebra. */
function BreakMarks({
  boundary,
  leftX,
  rightX,
  label,
}: {
  boundary: BreakBoundary;
  leftX: number;
  rightX: number;
  label: string | null;
}): JSX.Element {
  const cy = boundary.pixelCenter;
  const half = Math.max(boundary.pixelHalfGap, 3);
  const slantW = 5;
  const bothSides = boundary.spec.bothSides !== false;
  const mark = boundary.spec.mark ?? "slash";

  const slash = (cx: number) => (
    <>
      <line
        x1={cx - slantW}
        y1={cy + half + 2}
        x2={cx + slantW}
        y2={cy - half - 2}
        stroke="#1a1a1a"
        strokeWidth={1.2}
      />
      <line
        x1={cx - slantW}
        y1={cy + half - 1}
        x2={cx + slantW}
        y2={cy - half - 5}
        stroke="#1a1a1a"
        strokeWidth={1.2}
      />
    </>
  );

  return (
    <g>
      {mark !== "none" && slash(leftX)}
      {mark !== "none" && bothSides && slash(rightX)}
      {label && (
        <text
          x={leftX + 6}
          y={cy - half - 4}
          fontSize={8}
          fill="#1a1a1a"
          fontStyle="italic"
        >
          {label}
        </text>
      )}
    </g>
  );
}

/** Caminho SVG `M L L ...` a partir de pontos de pixel. */
function toPathD(pixels: { px: number; py: number }[]): string {
  if (pixels.length === 0) return "";
  const parts = pixels.map((p, i) => {
    const cmd = i === 0 ? "M" : "L";
    return `${cmd}${round(p.px)},${round(p.py)}`;
  });
  return parts.join(" ");
}

/** Arredonda para 2 casas, para a saída SVG ser estável/determinística. */
function round(v: number): number {
  return Math.round(v * 100) / 100;
}
