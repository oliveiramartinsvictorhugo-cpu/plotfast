import { describe, expect, it } from "vitest";
import { BrowserHost } from "./browser-host.js";
import {
  type ContractSeed,
  type HostFixture,
  type TauriBridge,
  PlotFastHostError,
  runHostContract,
  type TestApi,
} from "./index.js";
import { collectChannelBytes, TauriHost } from "./tauri-host.js";
import { decodeImportChunkPayload } from "./import-protocol.js";

let counter = 0;
const fixture: HostFixture = {
  async make(seed: ContractSeed) {
    const backend = new BrowserHost();
    const path = `bridge://project-${++counter}.plotfast`;
    backend.seed(path, {
      applicationIdOk: seed.applicationIdOk,
      userVersion: seed.userVersion,
      integrityOk: seed.integrityOk,
      samples: seed.samples,
      looseMeasurements: seed.looseMeasurements,
      steps: seed.steps,
    });
    const bridge: TauriBridge = {
      async invoke<T>(command: string, args: Record<string, unknown> = {}) {
        let result: unknown;
        switch (command) {
          case "open_project": {
            const opened = await backend.openProject(String(args.path));
            result = opened;
            break;
          }
          case "close_project": result = await backend.closeProject(String(args.handle)); break;
          case "project_tree": result = await backend.projectTree(String(args.handle)); break;
          case "figure_spec": result = await backend.figureSpec(String(args.handle), String(args.figureId)); break;
          case "dataset_cell_edits": result = await backend.datasetCellEdits(String(args.handle), String(args.datasetId)); break;
          case "dataset_chunk_row_counts": result = await backend.datasetChunkRowCounts(String(args.handle), String(args.datasetId)); break;
          case "begin_text_import": result = await backend.beginTextImport(String(args.handle), args.session as Parameters<BrowserHost["beginTextImport"]>[1]); break;
          case "abort_text_import": result = await backend.abortTextImport(String(args.handle), String(args.sessionId)); break;
          case "apply_command": result = await backend.applyCommand(String(args.handle), args.cmd as Parameters<BrowserHost["applyCommand"]>[1]); break;
          case "undo": result = await backend.undo(String(args.handle)); break;
          case "redo": result = await backend.redo(String(args.handle)); break;
          case "history_state": result = await backend.historyState(String(args.handle)); break;
          case "create_checkpoint": result = await backend.createCheckpoint(String(args.handle), String(args.name)); break;
          case "recovery_report": result = await backend.recoveryReport(String(args.handle)); break;
          default: throw new Error(`Comando inesperado: ${command}`);
        }
        return result as T;
      },
      async invokeRaw(command, payload) {
        if (command !== "write_import_chunk") throw new Error(`Comando binário inesperado: ${command}`);
        const chunk = decodeImportChunkPayload(payload);
        await backend.writeImportChunk(chunk.handle, chunk.sessionId, chunk.stream, chunk.chunkIndex, chunk.offset, chunk.bytes);
      },
      readChunk: ({ handle, datasetId, chunkIndex }) => backend.readChunk(handle, datasetId, chunkIndex),
      exportPng: async () => new Uint8Array([137, 80, 78, 71]),
    };
    return { host: new TauriHost(bridge), path };
  },
};

const api: TestApi = {
  describe,
  it,
  expect: expect as unknown as TestApi["expect"],
  async expectOpenError(fn, code) {
    await expect(fn()).rejects.toMatchObject({ name: "PlotFastHostError", code });
  },
};

describe("Contrato do PlotFastHost — TauriHost (transporte isolado)", () => {
  runHostContract(api, fixture);

  it("aguarda os blocos binários que chegam depois da resposta do invoke", async () => {
    const result = await collectChannelBytes("read_import_file", async (onChunk) => {
      setTimeout(() => onChunk(Uint8Array.from([5, 6, 7]).buffer), 0);
      return 3;
    });
    expect([...result]).toEqual([5, 6, 7]);
  });

  it("persiste checkpoints nomeados no estado do histórico", async () => {
    const { host, path } = await fixture.make({});
    const { handle } = await host.openProject(path);
    await host.applyCommand(handle, { kind: "AddSample", id: "s1", name: "A" });
    expect(await host.createCheckpoint(handle, "base" )).toBe(1);
    expect((await host.historyState(handle)).checkpoints).toEqual([{ name: "base", seq: 1 }]);
  });

  it("mantém os bytes retornados pelo transporte binário", async () => {
    const backend = new BrowserHost();
    const path = "bridge://chunk.plotfast";
    backend.seed(path, { chunks: { d1: [new Uint8Array([4, 5, 6]).buffer] } });
    const opened = await backend.openProject(path);
    const host = new TauriHost({
      invoke: async <T>() => undefined as T,
      invokeRaw: async () => undefined,
      readChunk: ({ handle, datasetId, chunkIndex }) => backend.readChunk(handle, datasetId, chunkIndex),
      exportPng: async () => new Uint8Array([137, 80, 78, 71]),
    });
    expect([...new Uint8Array(await host.readChunk(opened.handle, "d1", 0))]).toEqual([4, 5, 6]);
  });

  it("usa o seletor nativo e preserva bytes de arquivo", async () => {
    const content = new TextEncoder().encode("X,Y\n1,2\n");
    const host = new TauriHost({
      invoke: async <T>() => undefined as T,
      invokeRaw: async () => undefined,
      readChunk: async () => new ArrayBuffer(0),
      exportPng: async () => new Uint8Array(0),
      selectImportPath: async () => "C:\\dados\\medida.csv",
      readImportFile: async () => content,
    });

    const selected = await host.chooseTextImportFile();
    expect(selected?.name).toBe("medida.csv");
    expect([...selected!.bytes]).toEqual([...content]);
  });

  it("preserva erros tipados recebidos do runtime", async () => {
    const host = new TauriHost({
      invoke: async () => { throw new PlotFastHostError("NotPlotfast", "não é projeto"); },
      invokeRaw: async () => undefined,
      readChunk: async () => new ArrayBuffer(0),
      exportPng: async () => new Uint8Array(0),
    });
    await expect(host.openProject("invalid.plotfast")).rejects.toMatchObject({ code: "NotPlotfast" });
  });

  it("exports PNG bytes through the host contract", async () => {
    let receivedSvg = "";
    const host = new TauriHost({
      invoke: async <T>() => undefined as T,
      invokeRaw: async () => undefined,
      readChunk: async () => new ArrayBuffer(0),
      exportPng: async (request) => {
        receivedSvg = request.svg;
        return Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
      },
    });
    const png = await host.exportPng({ svg: "<svg/>", width: 64, height: 32 });
    expect(receivedSvg).toBe("<svg/>");
    expect([...png]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  });

  it("persists FigureSpec commands and restores exact JSON through undo/redo", async () => {
    const { host, path } = await fixture.make({});
    const { handle } = await host.openProject(path);
    const initial = JSON.stringify({ schemaVersion: 1, figureId: "f1", preset: "custom" });
    const changed = JSON.stringify({ schemaVersion: 1, figureId: "f1", preset: "custom", title: "DRX" });
    await host.applyCommand(handle, { kind: "SetFigureSpec", id: "f1", from: null, to: initial });
    await host.applyCommand(handle, { kind: "SetFigureSpec", id: "f1", from: initial, to: changed });
    expect(await host.figureSpec(handle, "f1")).toBe(changed);
    expect((await host.undo(handle)).applied).toBe(true);
    expect(await host.figureSpec(handle, "f1")).toBe(initial);
    expect((await host.redo(handle)).applied).toBe(true);
    expect(await host.figureSpec(handle, "f1")).toBe(changed);
  });
});
