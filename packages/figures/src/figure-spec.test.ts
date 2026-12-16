import { describe, expect, it } from "vitest";
import {
  FIGURE_SPEC_VERSION,
  FigureSpecError,
  migrateFigureSpec,
  parseFigureSpec,
  serializeFigureSpec,
  validateFigureSpec,
  type FigureSpecV1,
} from "./figure-spec.js";

/** Small synthetic fixture. Dataset IDs are references, not embedded samples. */
const fixture: FigureSpecV1 = {
  schemaVersion: FIGURE_SPEC_VERSION,
  figureId: "figure-drx",
  preset: "journal",
  page: { width: 180, height: 120, unit: "mm" },
  typography: { family: "Arimo", fontSize: 9 },
  panels: [{
    id: "panel-main",
    xAxis: { id: "axis-two-theta", scale: "linear", domain: [10, 90], label: "2θ (°)" },
    yAxis: {
      id: "axis-counts", scale: "linear", domain: [0, 20000], label: "Intensidade (contagens)",
      breaks: [{ from: 2400, to: 17000, gap: 0.04, mark: "hatch", position: "auto" }],
    },
    series: [{
      id: "series-drx", datasetId: "dataset-synthetic-drx", xColumn: "two_theta",
      yColumn: "counts", kind: "line", color: "#2255aa", lineWidth: 1.2, visible: true,
    }],
  }],
  insets: [],
  objects: [{ id: "annotation-peak", kind: "text", x: 0.72, y: 0.18, text: "18 475", fontSize: 8 }],
};

function cloneFixture(): FigureSpecV1 {
  return structuredClone(fixture);
}

describe("@plotfast/figures FigureSpec v1", () => {
  it("valida e faz round-trip do JSON sintético sem embutir dados", () => {
    const encoded = serializeFigureSpec(fixture);
    const decoded = parseFigureSpec(encoded);
    expect(decoded).toEqual(fixture);
    expect(encoded).not.toContain("samples");
    expect(decoded.panels[0]?.series[0]?.datasetId).toBe("dataset-synthetic-drx");
  });

  it("serializa com ordem canônica de chaves e preserva a ordem semântica dos arrays", () => {
    const reordered = {
      objects: fixture.objects, insets: fixture.insets, panels: fixture.panels,
      typography: fixture.typography, page: fixture.page, preset: fixture.preset,
      figureId: fixture.figureId, schemaVersion: fixture.schemaVersion,
    };
    expect(serializeFigureSpec(reordered)).toBe(serializeFigureSpec(fixture));
    expect(serializeFigureSpec(fixture)).toBe(serializeFigureSpec(parseFigureSpec(serializeFigureSpec(fixture))));
  });

  it("normaliza em um documento validado sem mutar a entrada", () => {
    const input = cloneFixture();
    const before = structuredClone(input);
    expect(validateFigureSpec(input)).toEqual(fixture);
    expect(input).toEqual(before);
    expect(validateFigureSpec(input)).not.toBe(input);
  });

  it("migra explicitamente o rascunho v0 adicionando insets vazios", () => {
    const { insets: _insets, ...legacy } = fixture;
    const migrated = migrateFigureSpec({ ...legacy, schemaVersion: 0 });
    expect(migrated).toEqual(fixture);
  });

  it("rejeita versões futuras e migrações desconhecidas com erro tipado", () => {
    expect(() => parseFigureSpec(JSON.stringify({ ...fixture, schemaVersion: 2 })))
      .toThrowError(expect.objectContaining({ code: "unsupported_version", path: "$.schemaVersion" }));
    expect(() => migrateFigureSpec({ schemaVersion: 7 }))
      .toThrowError(expect.objectContaining({ code: "unsupported_version" }));
  });

  it("rejeita JSON malformado, campos desconhecidos e IDs duplicados", () => {
    expect(() => parseFigureSpec("{")).toThrowError(expect.objectContaining({ code: "invalid_json" }));
    expect(() => validateFigureSpec({ ...fixture, accidental: true }))
      .toThrowError(expect.objectContaining({ code: "invalid_spec", path: "$.accidental" }));
    const duplicateId = cloneFixture();
    duplicateId.objects[0]!.id = duplicateId.panels[0]!.id;
    expect(() => validateFigureSpec(duplicateId))
      .toThrowError(expect.objectContaining({ code: "invalid_spec" }));
  });

  it("valida domínio logarítmico, limites e ordenação das quebras", () => {
    const logDomain = cloneFixture();
    logDomain.panels[0]!.xAxis.scale = "log";
    logDomain.panels[0]!.xAxis.domain = [-1, 90];
    expect(() => validateFigureSpec(logDomain)).toThrowError(/domínio logarítmico/);

    const badBreak = cloneFixture();
    badBreak.panels[0]!.yAxis.breaks = [
      { from: 100, to: 500, gap: 0.03, mark: "hatch", position: "auto" },
      { from: 400, to: 600, gap: 0.03, mark: "hatch", position: "auto" },
    ];
    expect(() => validateFigureSpec(badBreak)).toThrowError(/ordenadas e não sobrepostas/);

    const logBreak = cloneFixture();
    logBreak.panels[0]!.xAxis.scale = "log";
    logBreak.panels[0]!.xAxis.domain = [1, 90];
    logBreak.panels[0]!.xAxis.breaks = [{ from: 10, to: 20, gap: 0.02, mark: "zigzag", position: "auto" }];
    expect(() => validateFigureSpec(logBreak)).toThrowError(/apenas em eixos lineares/);
  });

  it("exige pelo menos um painel e Arimo no schema atual", () => {
    const noPanels = cloneFixture();
    noPanels.panels = [];
    expect(() => validateFigureSpec(noPanels)).toThrowError(/pelo menos um painel/);
    const otherFont = { ...fixture, typography: { family: "Arial", fontSize: 9 } };
    expect(() => validateFigureSpec(otherFont)).toThrowError(FigureSpecError);
  });
});
