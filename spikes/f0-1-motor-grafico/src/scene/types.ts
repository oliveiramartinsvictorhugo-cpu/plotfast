/**
 * Tipos do modelo de cena (`SceneModel`) do Spike F0-1.
 *
 * Esta é uma versão simplificada do `FigureSpec` do plano (Seção 8 / Seção 26),
 * suficiente para validar a quebra de eixo no eixo `y` com o caso DRX. Não
 * cobre persistência `.plotfast`, objetos de anotação completos nem os 8
 * tipos de gráfico — isso é da Fase 1.
 */

/** Ponto de dados em coordenadas de dados (não de pixel). */
export interface DataPoint {
  x: number;
  y: number;
}

/** Uma série (curva) do gráfico. */
export interface SeriesSpec {
  /** Identificador estável da série, usado para compor `id`s SVG. */
  id: string;
  label: string;
  color: string;
  points: DataPoint[];
}

/** Estilo da marca de quebra desenhada sobre a moldura. */
export type BreakMark = "slash" | "zigzag" | "wave" | "none";

/**
 * Uma quebra em um eixo: a faixa `[from, to]` (em unidades de dados) é
 * removida do desenho. Espelha a tabela de opções da Seção 26.
 */
export interface AxisBreakSpec {
  /** Início da faixa removida (unidades de dados). */
  from: number;
  /** Fim da faixa removida (unidades de dados). */
  to: number;
  /**
   * Posição manual: fração (0..1) do comprimento do eixo ocupada pelo trecho
   * ANTES da quebra. `undefined` = automático (mesma escala nos dois trechos).
   */
  position?: number;
  /** Folga entre os trechos, em milímetros na figura final. Padrão 1.5 mm. */
  gapMm?: number;
  /** Estilo da marca. Padrão `slash`. */
  mark?: BreakMark;
  /** Repete a marca na moldura oposta. Padrão `true`. */
  bothSides?: boolean;
  /** Escreve o valor real do máximo cortado ("máx. 18475"). Padrão `true`. */
  labelMax?: boolean;
}

/** Configuração de um eixo linear, com quebras opcionais. */
export interface AxisSpec {
  label: string;
  /** Domínio total do eixo em unidades de dados: `[min, max]`. */
  domain: [number, number];
  /** Quebras aplicadas a este eixo (até 3, por legibilidade). */
  breaks?: AxisBreakSpec[];
}

/** Margens da área de plotagem dentro da figura, em milímetros. */
export interface MarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Especificação completa da figura consumida pelo `SceneModel`. */
export interface FigureSpec {
  /**
   * `id` da figura. Prefixa TODO `id` interno do SVG (recortes, gradientes,
   * marcadores) para evitar colisão entre múltiplos gráficos na mesma página.
   */
  id: string;
  /** Largura da figura final, em milímetros. */
  widthMm: number;
  /** Altura da figura final, em milímetros. */
  heightMm: number;
  margins: MarginsMm;
  x: AxisSpec;
  y: AxisSpec;
  series: SeriesSpec[];
}
