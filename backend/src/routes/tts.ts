import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../lib/asyncHandler.js";
import type { TtsClient } from "../services/ttsClient.js";

const bodySchema = z.object({
  text: z.string().trim().min(1, "informe o texto").max(600, "máximo de 600 caracteres"),
  language: z.string().trim().toLowerCase().min(2).max(5).default("pt"),
  engine: z.enum(["mms", "bark"]).optional(),
});

export function ttsRouter(tts: TtsClient) {
  const router = Router();

  router.get(
    "/voices",
    asyncHandler(async (_req, res) => {
      res.json(await tts.voices());
    }),
  );

  router.post(
    "/",
    asyncHandler(async (req, res) => {
      const { text, language, engine } = bodySchema.parse(req.body);
      const result = await tts.synthesize(text, language, engine);
      res.set(result.headers);
      res.set("Access-Control-Expose-Headers", Object.keys(result.headers).join(", "));
      res.type(result.contentType).send(result.audio);
    }),
  );

  return router;
}
