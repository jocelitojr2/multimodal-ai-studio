import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createRagService } from "../services/ragService.js";
import type { Embedder } from "../services/models.js";

// Embedder falso: vetor de presença de palavras-chave (determinístico, sem modelo).
const VOCAB = ["wcag", "contraste", "legenda", "audiodescrição", "quantização", "rag", "leitores", "tela"];
const fakeEmbed: Embedder = async (texts, kind) =>
  texts.map((t) => {
    const lower = t.toLowerCase();
    const v = VOCAB.map((w) => (lower.includes(w) ? 1 : 0));
    // Dimensão extra para textos sem palavra-chave: ortogonal a todo o resto.
    return [...v, kind === "query" && !v.some(Boolean) ? 1 : 0];
  });

async function makeService(generate: Parameters<typeof createRagService>[2]) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "rag-"));
  const opts = {
    knowledgeDir: path.resolve("knowledge"),
    indexPath: path.join(dir, "index.json"),
    embedModel: "fake",
    llmModel: "fake-llm",
    llmEnabled: true,
    topK: 3,
    minScore: 0.5,
    maxNewTokens: 50,
    chunkSize: 700,
    chunkOverlap: 100,
  };
  return { service: createRagService(opts, vi.fn(fakeEmbed), generate), opts };
}

describe("RagService", () => {
  it("indexa a base, persiste o índice e responde com fontes", async () => {
    const generate = vi.fn(async () => "O contraste mínimo é 4,5 para 1 [1].");
    const { service, opts } = await makeService(generate);
    await service.init();
    expect(service.status().documents).toBe(6);
    expect(service.status().chunks).toBeGreaterThan(10);

    const saved = JSON.parse(await readFile(opts.indexPath, "utf8"));
    expect(saved.chunks[0].embedding).toHaveLength(VOCAB.length + 1);

    const answer = await service.query("Qual o contraste mínimo da WCAG?");
    expect(answer.mode).toBe("generative");
    expect(answer.sources[0].source).toBe("02-wcag.md");
    const prompt = generate.mock.calls[0][0] as Array<{ content: string }>;
    expect(prompt[1].content).toContain("CONTEXTO:");
  });

  it("sem contexto relevante não chama o LLM", async () => {
    const generate = vi.fn(async () => "x");
    const { service } = await makeService(generate);
    const answer = await service.query("Qual a capital da França?");
    expect(answer.mode).toBe("no_context");
    expect(generate).not.toHaveBeenCalled();
  });

  it("se o LLM falhar, devolve resposta extrativa", async () => {
    const { service } = await makeService(async () => {
      throw new Error("sem memória");
    });
    const answer = await service.query("O que é audiodescrição?");
    expect(answer.mode).toBe("extractive");
    expect(answer.answer).toMatch(/^\[1\]/);
  });
});
