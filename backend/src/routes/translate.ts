import { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import type { Translator } from "../services/translator.js";

const bodySchema = z.object({
  text: z.string().trim().min(1, "informe o texto").max(config.translation.maxChars, `máximo de ${config.translation.maxChars} caracteres`),
  target: z.string().trim().toLowerCase().min(2).max(5),
});

export function translateRouter(translator: Translator) {
  const router = Router();

  router.get("/languages", (_req, res) => {
    res.json({ languages: translator.languages().map(({ code, name, model }) => ({ code, name, model })) });
  });

  router.post(
    "/",
    asyncHandler(async (req, res) => {
      const { text, target } = bodySchema.parse(req.body);
      res.json(await translator.translate(text, target));
    }),
  );

  return router;
}
