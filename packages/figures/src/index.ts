// @plotfast/figures — motor gráfico próprio (ADR-0002).
export const PACKAGE_NAME = "@plotfast/figures";

export {
  FIGURE_SPEC_VERSION,
  FigureSpecError,
  migrateFigureSpec,
  parseFigureSpec,
  serializeFigureSpec,
  validateFigureSpec,
} from "./figure-spec.js";
export type {
  AxisBreakSpec,
  AxisSpec,
  FigureObjectSpec,
  FigurePreset,
  FigureSpec,
  FigureSpecV1,
  InsetsSpec,
  PanelSpec,
  SeriesSpec,
} from "./figure-spec.js";
export {
  SceneBuildError,
  buildScene,
} from "./scene.js";
export type {
  DatasetResolver,
  FigureViewport,
  NumericBuffer,
  ResolvedDataset,
  SceneAxis,
  SceneModel,
  SceneObject,
  ScenePanel,
  SceneRect,
  SceneSeries,
  SceneTick,
  SceneAxisBreak,
  ScenePreflightIssue,
} from "./scene.js";
export {
  AxisScaleError,
  clipPolylineAtBreaks,
  createPiecewiseAxisScale,
} from "./piecewise-scale.js";
export type {
  AxisBreakMapping,
  AxisSegment,
  DataInterval,
  PiecewiseAxisScale,
  PolylinePoint,
} from "./piecewise-scale.js";
export { suggestPeakBreak } from "./peak-break.js";
export type { PeakBreakSuggestion } from "./peak-break.js";
export {
  createDecimationClient,
  createDecimationWorker,
  decimateIndicesCancellable,
  decimateIndices,
} from "./decimation.js";
export type {
  DecimatedPoint,
  DecimationClient,
  DecimationInput,
  DecimationOutcome,
  DecimationStrategy,
  WorkerDecimationMessage,
  WorkerDecimationRequest,
  WorkerDecimationResult,
  WorkerLike,
} from "./decimation.js";
export {
  renderSceneCanvas,
  renderSceneSvg,
} from "./render.js";
export { ArimoFontSet } from "./arimo-metrics.js";
export type {
  ArimoFaceFamily,
  ArimoFaceKey,
  ArimoFontBuffers,
  ArimoLayoutRun,
  MissingGlyph,
  ScientificTextLayout,
} from "./arimo-metrics.js";
export { ARIMO_FONT_URLS, loadArimoFontSet } from "./arimo-assets.js";
export { parseScientificMarkup, plainScientificText } from "./scientific-markup.js";
export type { ScientificMarkupRun, TextBaseline } from "./scientific-markup.js";
export { renderScientificSvgText } from "./scientific-svg.js";
export type { ScientificSvgOptions } from "./scientific-svg.js";
export type {
  CanvasRenderOptions,
  SvgRenderOptions,
} from "./render.js";
export { FigureController, INITIAL_FIGURE_TOOLS } from "./controller.js";
export type {
  FigureCommandPort,
  FigureControllerSnapshot,
  FigureIntent,
  FigureTool,
  FigureToolId,
  SetFigureSpecCommand,
} from "./controller.js";
