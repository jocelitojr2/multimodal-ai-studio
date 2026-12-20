import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../lib/asyncHandler.js";
import type { RagService } from "../services/ragService.js";

const bodySchema = z.object({
  question: z.string().trim().min(3, "pergunta muito curta").max(500, "máximo de 500 caracteres"),
});

export function ragRouter(rag: RagService) {
  const router = Router();

  router.get("/sources", (_req, res) => {
    res.json({ status: rag.status(), documents: rag.documents() });
  });

  router.post(
    "/query",
    asyncHandler(async (req, res) => {
      const { question } = bodySchema.parse(req.body);
      res.json(await rag.query(question));
    }),
  );

  return router;
}
