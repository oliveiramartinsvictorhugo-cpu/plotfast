import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // O Tauri espera uma porta fixa e falha caso ela esteja ocupada. Porta 5175
  // para não colidir com os Spikes F0-3 (5173) e F0-4 (5174).
  clearScreen: false,
  server: {
    port: 5175,
    strictPort: true,
    // Evita que o WebView2 sirva módulos em cache durante o spike.
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
    watch: {
      // Não observa o backend Rust.
      ignored: ["**/src-tauri/**"],
    },
  },
});
