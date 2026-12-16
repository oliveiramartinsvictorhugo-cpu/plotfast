// Bateria de teste de contrato do PlotFastHost (requirements.md R2.4).
//
// UMA bateria, parametrizada por uma fábrica de host, para rodar contra
// qualquer implementação: `BrowserHost` sempre (Vitest), e `TauriHost` onde a
// CI de GUI permitir (Tarefa 7). É o que torna a troca de runtime barata
// (ADR-0001): as duas implementações provam satisfazer o mesmo contrato.
//
// O arquivo não importa `vitest` no topo para não acoplar o contrato ao runner;
// recebe `describe`/`it`/`expect` por parâmetro (`TestApi`). Assim o mesmo
// módulo serve a qualquer runner.

import type { PlotFastHost } from "./host.js";
import { PlotFastHostError } from "./host.js";
import type { MeasurementNode } from "./model.js";

/**
 * Descreve o estado inicial de um projeto de teste de forma independente da
 * implementação. Cada host traduz isto para o seu backend (memória, SQLite…).
 */
export interface ContractSeed {
  applicationIdOk?: boolean;
  userVersion?: number;
  integrityOk?: boolean;
  samples?: { id: string; name: string; formula?: string | null }[];
  looseMeasurements?: MeasurementNode[];
  steps?: { id: string; enabled: boolean }[];
}

/**
 * Fábrica que o chamador fornece: dado um `seed`, prepara o backend e devolve o
 * host mais o caminho pelo qual `openProject` deve abri-lo.
 */
export interface HostFixture {
  make(seed: ContractSeed): Promise<{ host: PlotFastHost; path: string }>;
}

/** Subconjunto mínimo da API de um runner (Vitest, node:test…). */
export interface TestApi {
  describe(name: string, fn: () => void): void;
  it(name: string, fn: () => void | Promise<void>): void;
  expect: <T>(actual: T) => {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toBeNull(): void;
    toBeGreaterThanOrEqual(expected: number): void;
  };
  /** Espera que a promessa rejeite com um `PlotFastHostError` do código dado. */
  expectOpenError: (
    fn: () => Promise<unknown>,
    code: PlotFastHostError["code"],
  ) => Promise<void>;
}

/** Registra toda a bateria de contrato usando o runner e a fábrica dados. */
export function runHostContract(api: TestApi, fixture: HostFixture): void {
  const { describe, it, expect } = api;

  describe("PlotFastHost — abertura e validação (R3.3)", () => {
    it("rejeita arquivo que não é .plotfast (NotPlotfast)", async () => {
      await api.expectOpenError(async () => {
        const { host, path } = await fixture.make({ applicationIdOk: false });
        return host.openProject(path);
      }, "NotPlotfast");
    });

    it("rejeita falha de integridade (IntegrityFailed)", async () => {
      await api.expectOpenError(async () => {
        const { host, path } = await fixture.make({ integrityOk: false });
        return host.openProject(path);
      }, "IntegrityFailed");
    });

    it("abre esquema mais novo em somente leitura (readOnly)", async () => {
      const { host, path } = await fixture.make({ userVersion: 99 });
      const opened = await host.openProject(path);
      expect(opened.readOnly).toBe(true);
    });

    it("abre projeto válido com handle utilizável", async () => {
      const { host, path } = await fixture.make({
        samples: [{ id: "s1", name: "Amostra 1" }],
      });
      const opened = await host.openProject(path);
      expect(opened.readOnly).toBe(false);
      expect(opened.tree.sampleCount).toBe(1);
    });
  });

  describe("PlotFastHost — árvore de metadados (R4)", () => {
    it("monta amostras e medições sem amostra ('Dados avulsos')", async () => {
      const loose: MeasurementNode = {
        id: "m-loose",
        technique: "Generic",
        instrumentProfile: null,
        acquiredAt: null,
        datasetId: null,
        nRows: null,
        nChunks: null,
      };
      const { host, path } = await fixture.make({
        samples: [{ id: "s1", name: "A" }],
        looseMeasurements: [loose],
      });
      const { handle } = await host.openProject(path);
      const tree = await host.projectTree(handle);
      expect(tree.sampleCount).toBe(1);
      expect(tree.looseMeasurements.length).toBe(1);
      expect(tree.measurementCount).toBe(1);
    });
  });

  describe("PlotFastHost — aplicar/desfazer/refazer (R5)", () => {
    it("aplica um comando e avança a posição do histórico", async () => {
      const { host, path } = await fixture.make({});
      const { handle } = await host.openProject(path);
      const r = await host.applyCommand(handle, {
        kind: "AddSample",
        id: "s1",
        name: "Nova",
      });
      expect(r.historyPosition).toBe(1);
      const st = await host.historyState(handle);
      expect(st.canUndo).toBe(true);
      expect(st.canRedo).toBe(false);
    });

    it("desfazer é o inverso: aplicar+desfazer volta ao estado inicial", async () => {
      const { host, path } = await fixture.make({
        samples: [{ id: "s0", name: "Zero" }],
      });
      const { handle } = await host.openProject(path);
      const before = await snapshotLogical(host, handle);
      await host.applyCommand(handle, { kind: "AddSample", id: "s1", name: "Um" });
      await host.undo(handle);
      const after = await snapshotLogical(host, handle);
      // R5.3 (nível lógico): conteúdo idêntico depois de aplicar e desfazer.
      expect(after).toBe(before);
    });

    it("refazer reaplica e o ciclo undo→redo é idempotente", async () => {
      const { host, path } = await fixture.make({});
      const { handle } = await host.openProject(path);
      await host.applyCommand(handle, { kind: "AddSample", id: "s1", name: "Um" });
      const applied = await snapshotLogical(host, handle);
      await host.undo(handle);
      const redo = await host.redo(handle);
      expect(redo.applied).toBe(true);
      expect(await snapshotLogical(host, handle)).toBe(applied);
    });

    it("desfazer no início e refazer no fim não têm efeito", async () => {
      const { host, path } = await fixture.make({});
      const { handle } = await host.openProject(path);
      const u = await host.undo(handle);
      expect(u.applied).toBe(false);
      await host.applyCommand(handle, { kind: "AddSample", id: "s1", name: "Um" });
      const r = await host.redo(handle);
      expect(r.applied).toBe(false);
    });

    it("aplicar com o cursor no meio trunca o redo", async () => {
      const { host, path } = await fixture.make({});
      const { handle } = await host.openProject(path);
      await host.applyCommand(handle, { kind: "AddSample", id: "a", name: "A" });
      await host.applyCommand(handle, { kind: "AddSample", id: "b", name: "B" });
      await host.undo(handle); // desfaz B; cursor no meio
      await host.applyCommand(handle, { kind: "AddSample", id: "c", name: "C" });
      const st = await host.historyState(handle);
      expect(st.canRedo).toBe(false); // B não é mais refazível
      expect(st.length).toBe(2); // a, c
    });

    it("renomear ida e volta preserva o estado", async () => {
      const { host, path } = await fixture.make({
        samples: [{ id: "s1", name: "Antigo" }],
      });
      const { handle } = await host.openProject(path);
      const before = await snapshotLogical(host, handle);
      await host.applyCommand(handle, {
        kind: "RenameSample",
        id: "s1",
        from: "Antigo",
        to: "Novo",
      });
      await host.undo(handle);
      expect(await snapshotLogical(host, handle)).toBe(before);
    });

    it("alterna o enabled de um step e desfaz", async () => {
      const { host, path } = await fixture.make({
        steps: [{ id: "step1", enabled: true }],
      });
      const { handle } = await host.openProject(path);
      const before = await snapshotLogical(host, handle);
      await host.applyCommand(handle, {
        kind: "SetStepEnabled",
        stepId: "step1",
        enabled: false,
      });
      await host.undo(handle);
      expect(await snapshotLogical(host, handle)).toBe(before);
    });

    it("sequência de comandos: desfazer tudo volta à origem (R5.3)", async () => {
      const { host, path } = await fixture.make({
        samples: [{ id: "base", name: "Base" }],
        steps: [{ id: "step1", enabled: true }],
      });
      const { handle } = await host.openProject(path);
      const origin = await snapshotLogical(host, handle);
      await host.applyCommand(handle, { kind: "AddSample", id: "a", name: "A" });
      await host.applyCommand(handle, {
        kind: "RenameSample",
        id: "base",
        from: "Base",
        to: "Base2",
      });
      await host.applyCommand(handle, {
        kind: "SetStepEnabled",
        stepId: "step1",
        enabled: false,
      });
      await host.undo(handle);
      await host.undo(handle);
      await host.undo(handle);
      expect(await snapshotLogical(host, handle)).toBe(origin);
      const st = await host.historyState(handle);
      expect(st.position).toBe(0);
      expect(st.canRedo).toBe(true);
    });
  });

  describe("PlotFastHost — recuperação (R6)", () => {
    it("abertura limpa não traz relatório de recuperação", async () => {
      const { host, path } = await fixture.make({});
      const { handle } = await host.openProject(path);
      expect(await host.recoveryReport(handle)).toBeNull();
    });
  });
}

/**
 * Snapshot lógico para a igualdade de estado. Usa o `snapshot()` do host quando
 * ele o expõe (BrowserHost); senão, reconstrói a partir da árvore + nomes, para
 * o contrato não depender de método específico de uma implementação.
 */
async function snapshotLogical(
  host: PlotFastHost,
  handle: string,
): Promise<string> {
  const withSnapshot = host as { snapshot?: (h: string) => string };
  if (typeof withSnapshot.snapshot === "function") {
    return withSnapshot.snapshot(handle);
  }
  const tree = await host.projectTree(handle);
  const samples = tree.samples
    .map((s) => ({ id: s.id, name: s.name, formula: s.formula }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const loose = tree.looseMeasurements
    .map((m) => m.id)
    .sort((a, b) => a.localeCompare(b));
  return JSON.stringify({ samples, loose });
}
