import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Isolamento de origem libera SharedArrayBuffer: o ONNX Runtime usa várias threads da CPU.
const isolationHeaders = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "credentialless",
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  server: {
    port: 5173,
    headers: isolationHeaders,
    // Em desenvolvimento, /api vai para o backend Node (em produção quem faz isso é o Nginx).
    proxy: { "/api": { target: process.env.VITE_API_PROXY ?? "http://localhost:3001", changeOrigin: true } },
  },
  preview: { port: 5173, headers: isolationHeaders },
  worker: { format: "es" },
  // O Transformers.js traz o onnxruntime-web; deixar fora do pre-bundle evita problemas com o WASM.
  optimizeDeps: { exclude: ["@huggingface/transformers"] },
  build: { target: "es2022" },
});
