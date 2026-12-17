/** Copy and a compact SVG trace for the family selector. */
export const PLOT_FAMILY_GUIDE = {
  line: { label: "Linha", description: "Ligue medições ordenadas, como intensidade em função do tempo.", path: "M4 34 L15 24 L25 28 L37 9 L49 17 L60 5" },
  scatter: { label: "Dispersão", description: "Compare pares X/Y sem pressupor continuidade.", path: "M6 34 L15 22 L26 28 L38 10 L49 17 L59 7" },
  step: { label: "Degraus", description: "Mostre valores que mudam em patamares.", path: "M4 34 H20 V25 H38 V12 H60" },
  area: { label: "Área", description: "Destaque a quantidade acumulada abaixo da curva.", path: "M4 34 L15 24 L27 28 L40 11 L60 18" },
  bar: { label: "Barras", description: "Compare categorias ou medições discretas.", path: "M8 34 V21 H17 V34 M27 34 V11 H36 V34 M47 34 V17 H56 V34" },
  errorBars: { label: "Barras de erro", description: "Mostre incertezas por ponto; requer coluna de erro X ou Y.", path: "M8 28 V15 M4 15 H12 M4 28 H12 M28 23 V8 M24 8 H32 M24 23 H32 M48 32 V15 M44 15 H52 M44 32 H52" },
  histogram: { label: "Histograma", description: "Mostre a frequência de valores em intervalos.", path: "M5 34 V28 H13 V34 M13 34 V18 H21 V34 M21 34 V8 H29 V34 M29 34 V12 H37 V34 M37 34 V22 H45 V34 M45 34 V30 H53 V34" },
  histogram2d: { label: "Histograma 2D", description: "Conte observações em células X/Y.", path: "M5 6 H25 V25 H5 Z M27 6 H57 V16 H27 Z M27 18 H57 V34 H27 Z" },
  box: { label: "Box plot", description: "Compare mediana e dispersão entre grupos.", path: "M8 6 V34 M3 6 H13 M3 34 H13 M22 12 H48 V29 H22 Z M22 21 H48 M56 6 V34" },
  violin: { label: "Violino", description: "Compare distribuições e densidade.", path: "M32 5 C8 13 14 28 32 35 C50 28 56 13 32 5 Z" },
  heatmap: { label: "Mapa de calor", description: "Mostre uma variável Z sobre a malha X/Y; requer coluna Z.", path: "M5 6 H25 V25 H5 Z M27 6 H57 V16 H27 Z M27 18 H57 V34 H27 Z" },
  contour: { label: "Contorno", description: "Mostre curvas de nível da variável Z; requer coluna Z.", path: "M5 30 C20 5 38 35 60 8 M5 36 C23 14 38 42 60 18 M5 23 C16 2 40 26 60 4" },
  image: { label: "Imagem", description: "Mostre valores Z como pixels sobre X/Y; requer coluna Z.", path: "M5 5 H59 V35 H5 Z M5 28 L18 15 L29 24 L42 10 L59 31" },
  qq: { label: "Q–Q", description: "Compare quantis observados com quantis teóricos.", path: "M5 34 L59 5 M8 31 L12 28 M22 22 L25 20 M36 18 L39 15 M52 8 L55 10" },
  residual: { label: "Resíduos", description: "Inspecione desvios em torno da linha zero.", path: "M4 20 H60 M8 15 L8 20 M20 20 L20 28 M33 9 L33 20 M46 20 L46 25 M56 15 L56 20" },
} as const;

export type PlotFamilyName = keyof typeof PLOT_FAMILY_GUIDE;
