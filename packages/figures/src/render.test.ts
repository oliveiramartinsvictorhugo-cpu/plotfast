import { describe, expect, it } from "vitest";
import { buildScene, renderSceneCanvas, renderSceneSvg, type FigureSpec } from "./index.js";

const figure: FigureSpec = {
  schemaVersion: 1,
  figureId: "render-figure",
  preset: "custom",
  page: { width: 140, height: 90, unit: "mm" },
  typography: { family: "Arimo", fontSize: 9 },
  panels: [{
    id: "panel-render",
    xAxis: { id: "x-render", scale: "linear", domain: [0, 4], label: "Tempo (s)" },
    yAxis: { id: "y-render", scale: "linear", domain: [0, 5], label: "Sinal χ" },
    series: [{
      id: "series-render", datasetId: "dataset-render", xColumn: "x", yColumn: "y",
      kind: "line", color: "#123456", lineWidth: 2, visible: true,
    }],
  }],
  insets: [],
  objects: [{ id: "label", kind: "text", x: 0.1, y: 0.1, text: "A&B <C>", fontSize: 10 }],
};

const scene = buildScene(figure, {
  resolve: () => ({
    revision: 1,
    columns: { x: Float64Array.from([0, 1, 2, 3, 4]), y: Float64Array.from([0, 2, 4, 3, 5]) },
  }),
}, { width: 500, height: 320, devicePixelRatio: 2 });

describe("scene renderers", () => {
  it("renders axis formatting, opposite frame, dashed curves, markers and offsets", () => {
    const spec = structuredClone(figure);
    spec.panels[0]!.xAxis.showOpposite = true;
    spec.panels[0]!.xAxis.minorTicks = 2;
    spec.panels[0]!.xAxis.numberFormat = "fixed";
    spec.panels[0]!.xAxis.decimals = 1;
    Object.assign(spec.panels[0]!.series[0]!, { lineStyle: "dashed", marker: "square", markerSize: 4, offsetX: .5, offsetY: 1 });
    const styled = buildScene(spec, { resolve: () => ({ revision: 1, columns: { x: Float64Array.from([0, 1, 2]), y: Float64Array.from([1, 2, 3]) } }) }, { width: 500, height: 320 });
    expect(styled.panels[0]!.series[0]!.x[0]).toBe(.5);
    expect(styled.panels[0]!.series[0]!.y[0]).toBe(2);
    const svg = renderSceneSvg(styled);
    expect(svg).toContain('stroke-dasharray="7 4"');
    expect(svg).toContain('width="8" height="8"');
    expect(svg).toContain('0.0');
  });
  it("generates deterministic SVG with vector traces, axes, text and isolated IDs", () => {
    const svg = renderSceneSvg(scene, { title: "Synthetic figure" });
    expect(svg).toBe(renderSceneSvg(scene, { title: "Synthetic figure" }));
    expect(svg).toMatchSnapshot();
    expect(svg).toContain("<svg xmlns=\"http://www.w3.org/2000/svg\"");
    expect(svg).toContain("render-figure--clip--panel-render");
    expect(svg).toContain("render-figure--object--label");
    expect(svg).toContain("A&amp;B &lt;C&gt;");
    expect(svg).toContain("Sinal χ");
    expect(svg).toContain("<path d=\"M ");
    expect(renderSceneSvg(scene, { includeSeries: false })).not.toContain("data-series-id");
  });

  it("renders scatter, bar and area series with matching SVG primitives", () => {
    const byKind = (kind: "scatter" | "bar" | "area") => {
      const spec = structuredClone(figure);
      spec.panels[0]!.series[0]!.kind = kind;
      return buildScene(spec, {
        resolve: () => ({ revision: 1, columns: { x: Float64Array.from([0, 1, 2, 3, 4]), y: Float64Array.from([0, 2, 4, 3, 5]) } }),
      }, { width: 500, height: 320 });
    };
    expect(renderSceneSvg(byKind("scatter"))).toContain("<circle cx=");
    expect(renderSceneSvg(byKind("bar"))).toContain("<rect x=");
    expect(renderSceneSvg(byKind("area"))).toContain("fill-opacity=\"0.35\"");
  });

  it("exposes an axis-break control with a keyboard target and enlarged hit area", () => {
    const spec = structuredClone(figure);
    spec.panels[0]!.yAxis.breaks = [{ from: 1, to: 4, gap: 0.04, mark: "hatch", position: "auto" }];
    const brokenScene = buildScene(spec, {
      resolve: () => ({ revision: 1, columns: { x: Float64Array.from([0, 1, 2, 3, 4]), y: Float64Array.from([0, 2, 4, 3, 5]) } }),
    }, { width: 500, height: 320 });
    const svg = renderSceneSvg(brokenScene);
    expect(svg).toContain('class="axis-break"');
    expect(svg).toContain('role="button" tabindex="0" aria-label="Quebra de eixo Sinal χ, de 1 até 4"');
    expect(svg).toContain('class="axis-break-hit-area"');
    expect(svg).toContain('width="18" height="18"');
  });

  it("draws series to a scaled Canvas 2D context and respects the D3-generated path", () => {
    const calls: string[] = [];
    const context = {
      setTransform: (..._args: number[]) => calls.push("setTransform"),
      clearRect: (..._args: number[]) => calls.push("clearRect"),
      save: () => calls.push("save"),
      restore: () => calls.push("restore"),
      beginPath: () => calls.push("beginPath"),
      rect: (..._args: number[]) => calls.push("rect"),
      clip: () => calls.push("clip"),
      moveTo: (..._args: number[]) => calls.push("moveTo"),
      lineTo: (..._args: number[]) => calls.push("lineTo"),
      closePath: () => calls.push("closePath"),
      bezierCurveTo: (..._args: number[]) => calls.push("bezierCurveTo"),
      quadraticCurveTo: (..._args: number[]) => calls.push("quadraticCurveTo"),
      arc: (..._args: number[]) => calls.push("arc"),
      stroke: () => calls.push("stroke"),
      strokeStyle: "",
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;
    const canvas = {
      width: 0,
      height: 0,
      getContext: (kind: string) => kind === "2d" ? context : null,
    } as unknown as HTMLCanvasElement;

    renderSceneCanvas(canvas, scene);
    expect(canvas.width).toBe(1000);
    expect(canvas.height).toBe(640);
    expect(calls).toContain("setTransform");
    expect(calls).toContain("clip");
    expect(calls).toContain("moveTo");
    expect(calls).toContain("lineTo");
    expect(calls).toContain("stroke");
  });
});
