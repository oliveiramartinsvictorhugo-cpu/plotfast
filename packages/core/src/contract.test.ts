import { describe, expect, it } from "vitest";
import { BrowserHost } from "./browser-host.js";
import {
  type ContractSeed,
  type HostFixture,
  PlotFastHostError,
  runHostContract,
  type TestApi,
} from "./index.js";

// Fábrica da bateria de contrato para o BrowserHost: cada cenário ganha um
// host novo e um caminho semeado com o estado inicial descrito.
let counter = 0;
const fixture: HostFixture = {
  async make(seed: ContractSeed) {
    const host = new BrowserHost();
    const path = `mem://project-${++counter}.plotfast`;
    host.seed(path, {
      applicationIdOk: seed.applicationIdOk,
      userVersion: seed.userVersion,
      integrityOk: seed.integrityOk,
      samples: seed.samples,
      looseMeasurements: seed.looseMeasurements,
      steps: seed.steps,
    });
    return { host, path };
  },
};

// Adapta o `expect` do Vitest ao subconjunto `TestApi` e implementa
// `expectOpenError` com o matcher de rejeição do Vitest.
const api: TestApi = {
  describe,
  it,
  expect: expect as unknown as TestApi["expect"],
  async expectOpenError(fn, code) {
    await expect(fn()).rejects.toMatchObject({
      name: "PlotFastHostError",
      code,
    });
  },
};

describe("Contrato do PlotFastHost — BrowserHost", () => {
  runHostContract(api, fixture);

  it("PlotFastHostError carrega o código tipado", () => {
    const err = new PlotFastHostError("NotPlotfast", "x");
    expect(err.code).toBe("NotPlotfast");
    expect(err).toBeInstanceOf(Error);
  });
});
