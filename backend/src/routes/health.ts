import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler.js";
import type { TtsClient } from "../services/ttsClient.js";

export function healthRouter(tts: TtsClient, extra: () => Record<string, unknown> = () => ({})) {
  const router = Router();
  router.get(
    "/",
    asyncHandler(async (_req, res) => {
      const ttsUp = await tts.health();
      res.json({ status: "ok", services: { backend: "ok", tts: ttsUp ? "ok" : "down" }, ...extra() });
    }),
  );
  return router;
}
