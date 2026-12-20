/** Teste manual do RAG com os modelos reais: npx tsx src/scripts/smokeRag.ts */
import { config } from "../config.js";
import { createEmbedder, createGenerator } from "../services/models.js";
import { createRagService } from "../services/ragService.js";

const rag = createRagService(config.rag, createEmbedder(config.rag.embedModel), createGenerator(config.rag.llmModel));
await rag.init();
console.log(rag.status());
const questions = [
  "Qual é o contraste mínimo exigido pela WCAG no nível AA?",
  "O que é RAG e por que reduz alucinações?",
  "Quais modelos o Multimodal AI Studio usa para síntese de fala?",
  "O que é audiodescrição?",
  "Quem ganhou a Copa do Mundo de 2002?",
];
for (const q of questions) {
  const r = await rag.query(q);
  console.log(`\nP: ${q}\n[${r.mode}, ${r.elapsedMs} ms, top=${r.sources.map((s) => `${s.source}:${s.score}`).join(" ")}]\nR: ${r.answer}`);
}
console.log("rss MB", Math.round(process.memoryUsage().rss / 1e6));
