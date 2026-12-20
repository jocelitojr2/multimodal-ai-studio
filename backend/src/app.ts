/** Monta o app Express com dependências injetáveis (facilita testes sem modelos). */
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { config } from "./config.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { healthRouter } from "./routes/health.js";
import { ragRouter } from "./routes/rag.js";
import { translateRouter } from "./routes/translate.js";
import { ttsRouter } from "./routes/tts.js";
import type { RagService } from "./services/ragService.js";
import type { Translator } from "./services/translator.js";
import type { TtsClient } from "./services/ttsClient.js";

export interface AppDeps {
  translator: Translator;
  tts: TtsClient;
  rag: RagService;
}

export function createApp({ translator, tts, rag }: AppDeps) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin.split(",").map((o) => o.trim()) }));
  app.use(express.json({ limit: "64kb" }));
  // Protege a CPU: inferência é cara, então limitamos pedidos por IP.
  app.use("/api", rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: "draft-8", legacyHeaders: false }));

  app.use("/api/health", healthRouter(tts, () => ({ rag: rag.status() })));
  app.use("/api/translate", translateRouter(translator));
  app.use("/api/tts", ttsRouter(tts));
  app.use("/api/rag", ragRouter(rag));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
