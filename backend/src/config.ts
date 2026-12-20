/** Configuração do backend lida de variáveis de ambiente (sem segredos: tudo é local). */
import path from "node:path";

const num = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

const root = process.cwd();

export const config = {
  port: num("PORT", 3001),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  ttsUrl: (process.env.TTS_URL ?? "http://localhost:5002").replace(/\/$/, ""),
  ttsTimeoutMs: num("TTS_TIMEOUT_MS", 180_000),
  modelsCacheDir: process.env.MODELS_CACHE_DIR ?? path.join(root, ".hf-cache"),
  translation: {
    maxLoadedModels: num("TRANSLATION_MAX_LOADED_MODELS", 2),
    maxChars: num("TRANSLATION_MAX_CHARS", 1500),
  },
  rag: {
    knowledgeDir: process.env.KNOWLEDGE_DIR ?? path.join(root, "knowledge"),
    indexPath: process.env.RAG_INDEX_PATH ?? path.join(root, "data", "index.json"),
    embedModel: process.env.RAG_EMBED_MODEL ?? "Xenova/multilingual-e5-small",
    llmModel: process.env.RAG_LLM_MODEL ?? "onnx-community/Qwen2.5-0.5B-Instruct",
    llmEnabled: (process.env.RAG_LLM_ENABLED ?? "true").toLowerCase() !== "false",
    topK: num("RAG_TOP_K", 4),
    minScore: Number(process.env.RAG_MIN_SCORE ?? 0.78),
    maxNewTokens: num("RAG_MAX_NEW_TOKENS", 220),
    chunkSize: num("RAG_CHUNK_SIZE", 700),
    chunkOverlap: num("RAG_CHUNK_OVERLAP", 120),
  },
} as const;

export type AppConfig = typeof config;
