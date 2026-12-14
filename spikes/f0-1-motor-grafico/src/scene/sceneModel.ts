import {
  buildPiecewiseScale,
  type AxisSegment,
  type BreakBoundary,
  type PiecewiseScale,
} from "./piecewiseScale";
import type { FigureSpec, SeriesSpec } from "./types";

/**
 * `SceneModel` — núcleo do motor gráfico do Spike F0-1.
 *
 * Recebe um `FigureSpec` e calcula a geometria da cena (em pixels), as escalas
 * por partes dos eixos `x` e `y` (incluindo a quebra de eixo) e os dados de
 * desenho (marcas de eixo, fronteiras de quebra, caminhos das séries).
 *
 * O mesmo modelo alimenta a saída SVG e a futura saída Canvas 2D (tarefa 3),
 * garantindo que tela e exportação partam da MESMA geometria.
 */

/** Marca de eixo (tick) já posicionada em pixel. */
export interface AxisTick {
  value: number;
  label: string;
  pixel: number;
}

/** Segmento de caminho de uma série em um único trecho do eixo. */
export interface SeriesSegmentPath {
  /** Índice do trecho `y` a que pertence (para recorte). */
  ySegmentIndex: number;
  /** Pontos em coordenadas de pixel. */
  pixels: { px: number; py: number }[];
}

/** Dados de desenho de uma série, já quebrados por trecho do eixo. */
export interface SeriesDrawData {
  spec: SeriesSpec;
  paths: SeriesSegmentPath[];
}

export class SceneModel {
  readonly spec: FigureSpec;

  /** Resolução de renderização em pixels por milímetro. */
  readonly pxPerMm: number;

  /** Dimensões da figura inteira, em pixels. */
  readonly widthPx: number;
  readonly heightPx: number;

  /** Retângulo da área de plotagem (dentro das margens), em pixels. */
  readonly plot: { x: number; y: number; width: number; height: number };

  readonly xScale: PiecewiseScale;
  readonly yScale: PiecewiseScale;

  constructor(spec: FigureSpec, pxPerMm = 4) {
    this.spec = spec;
    this.pxPerMm = pxPerMm;

    this.widthPx = spec.widthMm * pxPerMm;
    this.heightPx = spec.heightMm * pxPerMm;

    const m = spec.margins;
    this.plot = {
      x: m.left * pxPerMm,
      y: m.top * pxPerMm,
      width: (spec.widthMm - m.left - m.right) * pxPerMm,
      height: (spec.heightMm - m.top - m.bottom) * pxPerMm,
    };

    // Eixo x: da esquerda (pxStart) para a direita (pxEnd).
    this.xScale = buildPiecewiseScale({
      domain: spec.x.domain,
      pxStart: this.plot.x,
      pxEnd: this.plot.x + this.plot.width,
      breaks: spec.x.breaks,
      pxPerMm,
    });

    // Eixo y: SVG cresce para baixo, então o mínimo fica embaixo (pixel maior)
    // e o máximo em cima (pixel menor). Passamos pxStart/pxEnd invertidos.
    this.yScale = buildPiecewiseScale({
      domain: spec.y.domain,
      pxStart: this.plot.y + this.plot.height,
      pxEnd: this.plot.y,
      breaks: spec.y.breaks,
      pxPerMm,
    });
  }

  /**
   * Prefixa um `id` interno do SVG com o `id` da figura.
   *
   * REGRA OBRIGATÓRIA (requirement 1): todo `id` de recorte, gradiente ou
   * marcador precisa deste prefixo para não colidir entre múltiplos gráficos
   * na mesma página.
   */
  svgId(localId: string): string {
    return `${this.spec.id}-${localId}`;
  }

  /** Referência `url(#...)` já prefixada, para `clip-path`/`fill` etc. */
  svgRef(localId: string): string {
    return `url(#${this.svgId(localId)})`;
  }

  /** Marcas do eixo x, uma lista por trecho (concatenadas). */
  xTicks(countPerSegment = 8): AxisTick[] {
    return this.ticksFor(this.xScale, countPerSegment);
  }

  /** Marcas do eixo y, uma lista por trecho (concatenadas). */
  yTicks(countPerSegment = 5): AxisTick[] {
    return this.ticksFor(this.yScale, countPerSegment);
  }

  private ticksFor(scale: PiecewiseScale, countPerSegment: number): AxisTick[] {
    const ticks: AxisTick[] = [];
    for (const seg of scale.segments) {
      const values = seg.scale.ticks(countPerSegment);
      const format = seg.scale.tickFormat(countPerSegment);
      for (const v of values) {
        ticks.push({ value: v, label: format(v), pixel: seg.scale(v) });
      }
    }
    return ticks;
  }

  /** Fronteiras de quebra do eixo y (onde desenhar as marcas inclinadas). */
  get yBoundaries(): BreakBoundary[] {
    return this.yScale.boundaries;
  }

  /** Fronteiras de quebra do eixo x. */
  get xBoundaries(): BreakBoundary[] {
    return this.xScale.boundaries;
  }

  /** Trechos do eixo y (para gerar os retângulos de recorte). */
  get ySegments(): AxisSegment[] {
    return this.yScale.segments;
  }

  /**
   * Converte cada série em caminhos de pixel, QUEBRADOS por trecho do eixo y:
   * cada ponto é atribuído ao trecho que contém seu `y`. Pontos cujo `y` cai na
   * faixa removida interrompem o caminho (não são desenhados).
   */
  seriesDrawData(): SeriesDrawData[] {
    return this.spec.series.map((s) => this.drawSeries(s));
  }

  private drawSeries(series: SeriesSpec): SeriesDrawData {
    const segments = this.yScale.segments;
    const paths: SeriesSegmentPath[] = [];

    // Caminho corrente por trecho; fecha ao trocar de trecho ou ao sair do dado.
    let current: SeriesSegmentPath | null = null;

    const flush = () => {
      if (current && current.pixels.length > 0) {
        paths.push(current);
      }
      current = null;
    };

    for (const pt of series.points) {
      const px = this.xScale.scale(pt.x);
      const segIndex = segments.findIndex(
        (seg) => pt.y >= seg.domain[0] && pt.y <= seg.domain[1],
      );

      if (px === null || segIndex === -1) {
        // Fora do eixo x ou dentro de faixa y removida: interrompe o traço.
        flush();
        continue;
      }

      const py = segments[segIndex].scale(pt.y);
      if (current === null || current.ySegmentIndex !== segIndex) {
        flush();
        current = { ySegmentIndex: segIndex, pixels: [] };
      }
      current.pixels.push({ px, py });
    }
    flush();

    return { spec: series, paths };
  }

  /**
   * Rótulo do máximo cortado para uma fronteira de quebra do eixo y, quando
   * `labelMax` está ligado e há um pico de série acima da faixa removida.
   * Retorna `null` se não houver nada a rotular.
   */
  cutMaxLabel(boundary: BreakBoundary): string | null {
    if (boundary.spec.labelMax === false) return null;
    // Maior valor de dados acima da faixa removida, entre todas as séries.
    let max = -Infinity;
    for (const s of this.spec.series) {
      for (const p of s.points) {
        if (p.y > boundary.spec.to && p.y > max) max = p.y;
      }
    }
    if (max === -Infinity) return null;
    return `máx. ${Math.round(max)}`;
  }
}
