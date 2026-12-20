import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "../lib/httpError.js";
import { logger } from "../lib/logger.js";

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ error: "not_found", message: `Rota ${req.method} ${req.path} não existe.` });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const message = err.issues.map((i) => `${i.path.join(".") || "corpo"}: ${i.message}`).join("; ");
    res.status(400).json({ error: "validation_error", message });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: "invalid_json", message: "Corpo da requisição não é um JSON válido." });
    return;
  }
  if (err?.type === "entity.too.large") {
    res.status(413).json({ error: "payload_too_large", message: "Requisição grande demais." });
    return;
  }
  logger.error(err);
  res.status(500).json({ error: "internal_error", message: "Erro inesperado no servidor. Veja os logs do backend." });
};
