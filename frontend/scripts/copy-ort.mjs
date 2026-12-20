// Copia os binários WASM do ONNX Runtime para public/ort/, para o Transformers.js
// não depender de CDN externo (a legenda funciona offline depois do 1º download do modelo).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const dist = path.dirname(require.resolve("onnxruntime-web")); // .../onnxruntime-web/dist
const out = path.resolve("public/ort");
mkdirSync(out, { recursive: true });
for (const file of ["ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]) {
  copyFileSync(path.join(dist, file), path.join(out, file));
}
console.log(`ONNX Runtime WASM copiado para ${out}`);
