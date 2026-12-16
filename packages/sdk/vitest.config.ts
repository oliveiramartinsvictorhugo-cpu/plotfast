import { defineConfig } from "vitest/config";

// Escopa os testes a src/ para nunca pegar artefatos de build (dist/).
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
