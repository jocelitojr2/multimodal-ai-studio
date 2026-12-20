/** Ponto de entrada do backend (API Gateway). */
import { createApp } from "./app.js";
import { config } from "./config.js";
import { logger } from "./lib/logger.js";
import { createEmbedder, createGenerator } from "./services/models.js";
import { createRagService } from "./services/ragService.js";
import { createTranslator } from "./services/translator.js";
import { createTtsClient } from "./services/ttsClient.js";

const rag = createRagService(
  config.rag,
  createEmbedder(config.rag.embedModel),
  config.rag.llmEnabled ? createGenerator(config.rag.llmModel) : null,
);

const app = createApp({ translator: createTranslator(), tts: createTtsClient(), rag });

const server = app.listen(config.port, () => {
  logger.info(`Backend ouvindo em http://localhost:${config.port}`);
  // Prepara o índice do RAG em segundo plano, sem atrasar a subida da API.
  rag.init().catch(() => undefined);
});

const shutdown = (signal: string) => {
  logger.info(`${signal} recebido, encerrando ...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
