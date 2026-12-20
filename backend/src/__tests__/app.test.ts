import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { HttpError } from "../lib/httpError.js";
import type { RagService } from "../services/ragService.js";
import { createTranslator } from "../services/translator.js";
import type { TtsClient } from "../services/ttsClient.js";

const translator = createTranslator(async (modelId) => ({
  run: async (inputs) => inputs.map((t) => `[${modelId}] ${t}`),
}));

const tts: TtsClient = {
  synthesize: vi.fn(async () => ({ audio: Buffer.from("RIFF"), contentType: "audio/wav", headers: { "x-tts-engine": "mms" } })),
  voices: async () => ({ engines: [] }),
  health: async () => true,
};

const rag: RagService = {
  init: async () => undefined,
  status: () => ({ ready: true, documents: 1, chunks: 2, llm: null }),
  documents: () => [{ source: "a.md", title: "A", chunks: 2 }],
  query: async (q) => ({ answer: `resposta: ${q}`, mode: "extractive", sources: [], model: null, elapsedMs: 1 }),
};

const app = createApp({ translator, tts, rag });

describe("API", () => {
  it("health informa o estado dos serviços", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.services).toEqual({ backend: "ok", tts: "ok" });
    expect(res.body.rag.ready).toBe(true);
  });

  it("traduz para português com o token de idioma do en-ROMANCE", async () => {
    const res = await request(app).post("/api/translate").send({ text: "A dog on the beach.", target: "PT" });
    expect(res.status).toBe(200);
    expect(res.body.text).toBe("[Xenova/opus-mt-en-ROMANCE] >>pt_BR<< A dog on the beach.");
    expect(res.body.target).toBe("pt");
  });

  it("inglês devolve o texto original sem carregar modelo", async () => {
    const res = await request(app).post("/api/translate").send({ text: "Hello", target: "en" });
    expect(res.body).toMatchObject({ text: "Hello", model: null });
  });

  it("valida o corpo da tradução", async () => {
    const res = await request(app).post("/api/translate").send({ text: "", target: "pt" });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("validation_error");
  });

  it("recusa idioma desconhecido", async () => {
    const res = await request(app).post("/api/translate").send({ text: "Hi", target: "xx" });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe("unsupported_language");
  });

  it("lista idiomas", async () => {
    const res = await request(app).get("/api/translate/languages");
    expect(res.body.languages.map((l: { code: string }) => l.code)).toEqual(["en", "pt", "es", "fr", "de", "it"]);
  });

  it("repassa o áudio do tts-service", async () => {
    const res = await request(app).post("/api/tts").send({ text: "Olá", language: "pt" });
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("audio/wav");
    expect(res.headers["x-tts-engine"]).toBe("mms");
  });

  it("propaga erros do tts-service com status e mensagem", async () => {
    vi.mocked(tts.synthesize).mockRejectedValueOnce(new HttpError(503, "tts_unavailable", "fora do ar"));
    const res = await request(app).post("/api/tts").send({ text: "Olá" });
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: "tts_unavailable", message: "fora do ar" });
  });

  it("consulta o RAG", async () => {
    const res = await request(app).post("/api/rag/query").send({ question: "O que é WCAG?" });
    expect(res.status).toBe(200);
    expect(res.body.answer).toBe("resposta: O que é WCAG?");
  });

  it("JSON inválido vira 400", async () => {
    const res = await request(app).post("/api/rag/query").set("Content-Type", "application/json").send("{oops");
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("invalid_json");
  });

  it("rota inexistente vira 404 em JSON", async () => {
    const res = await request(app).get("/api/nada");
    expect(res.status).toBe(404);
  });
});
