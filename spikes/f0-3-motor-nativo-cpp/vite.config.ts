import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // O Tauri espera uma porta fixa e falha caso ela esteja ocupada.
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      // Não observa o backend Rust.
      ignored: ["**/src-tauri/**"],
    },
  },
});
