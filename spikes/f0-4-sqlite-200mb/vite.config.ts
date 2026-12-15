import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // O Tauri espera uma porta fixa e falha caso ela esteja ocupada. Porta 5174
  // para não colidir com o Spike F0-3 (5173).
  clearScreen: false,
  server: {
    port: 5174,
    strictPort: true,
    // O WebView2 estava servindo módulos em cache mesmo após reiniciar o dev
    // server; estes cabeçalhos impedem o cache HTTP dos fontes durante o spike.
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
