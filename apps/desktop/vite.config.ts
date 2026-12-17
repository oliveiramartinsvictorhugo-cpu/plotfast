import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // O Tauri espera uma porta fixa e falha se ela estiver ocupada. Porta 1420
  // (padrão do Tauri), fora das usadas pelos spikes (5173/5174).
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      // Não observa o backend Rust.
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll("\\", "/");
          if (normalizedId.includes("/dockview-react/")
            || normalizedId.includes("/dockview-core/")
            || normalizedId.includes("/node_modules/dockview/")) return "dockview";
          if (normalizedId.includes("/packages/figures/src/")) return "figures";
          return undefined;
        },
      },
    },
  },
});
