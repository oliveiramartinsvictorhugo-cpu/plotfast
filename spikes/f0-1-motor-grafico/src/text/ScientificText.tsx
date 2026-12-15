import type { JSX } from "react";
import type { ArimoFontSet } from "./fontMetrics";
import { parseMarkup } from "./markup";

/**
 * Texto científico em SVG (tarefa 4).
 *
 * Renderiza a marcação (`<sub>`, `<sup>`, `<i>`, `<b>`) como um `<text>` com um
 * `<tspan>` por trecho. Pontos-chave (Seção 26):
 * - Sub/sobrescrito usam `dy` + tamanho menor, NÃO `baseline-shift` — o resvg
 *   e navegadores antigos nem sempre honram `baseline-shift`, mas honram `dy`.
 * - As posições `x` de cada `<tspan>` são absolutas e vêm das larguras medidas
 *   no ARQUIVO da fonte (opentype.js), não do navegador. Assim a tela e a
 *   rasterização (resvg) ficam alinhadas e determinísticas.
 */

export type TextAnchor = "start" | "middle" | "end";

export interface ScientificTextProps {
  markup: string;
  fonts: ArimoFontSet;
  x: number;
  y: number;
  fontSizePx: number;
  fill?: string;
  anchor?: TextAnchor;
  /** Rotação em graus em torno de (x, y). */
  rotateDeg?: number;
}

export function ScientificText({
  markup,
  fonts,
  x,
  y,
  fontSizePx,
  fill = "#1a1a1a",
  anchor = "start",
  rotateDeg,
}: ScientificTextProps): JSX.Element {
  const layouts = fonts.layout(parseMarkup(markup), fontSizePx);
  const total = fonts.totalWidth(layouts);

  // Origem do primeiro glifo conforme o ancoramento (calculado com a largura
  // medida na fonte, não com `text-anchor`, para controlar cada `<tspan>`).
  const startX = anchor === "middle" ? x - total / 2 : anchor === "end" ? x - total : x;

  let cursorX = startX;
  const tspans = layouts.map((l, i) => {
    const px = cursorX;
    cursorX += l.widthPx;
    return (
      <tspan
        key={i}
        x={round(px)}
        y={round(y + l.dyPx)}
        fontSize={round(l.fontSizePx)}
        fontWeight={l.fontWeight}
        fontStyle={l.fontStyle}
      >
        {l.run.text}
      </tspan>
    );
  });

  const transform = rotateDeg ? `rotate(${rotateDeg} ${round(x)} ${round(y)})` : undefined;

  return (
    <text fontFamily="Arimo" fill={fill} transform={transform} textAnchor="start">
      {tspans}
    </text>
  );
}

function round(v: number): number {
  return Math.round(v * 100) / 100;
}
