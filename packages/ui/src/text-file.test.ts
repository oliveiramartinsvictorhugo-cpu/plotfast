import { describe, expect, it } from "vitest";
import { pastedTextFile, readBrowserTextFile } from "./text-file.js";

describe("normalização de arquivos para importação", () => {
  it("lê bytes do arquivo do navegador sem alterar o conteúdo", async () => {
    const input = new TextEncoder().encode("X,Y\r\n1,2\r\n");
    const file = await readBrowserTextFile({
      name: "medida.csv",
      arrayBuffer: async () => input.slice().buffer,
    });
    expect(file.name).toBe("medida.csv");
    expect(new TextDecoder().decode(file.bytes)).toBe("X,Y\r\n1,2\r\n");
  });

  it("codifica texto colado em UTF-8 e define nome estável", () => {
    const file = pastedTextFile("Tempo,Contagem\n0,5\n");
    expect(file.name).toBe("clipboard.txt");
    expect(new TextDecoder().decode(file.bytes)).toBe("Tempo,Contagem\n0,5\n");
  });
});
