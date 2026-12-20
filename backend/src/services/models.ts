/** Carregadores preguiçosos dos modelos do RAG (embeddings e LLM) via Transformers.js. */
import { logger } from "../lib/logger.js";

export type Embedder = (texts: string[], kind: "query" | "passage") => Promise<number[][]>;

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}
export type Generator = (messages: ChatMessage[], maxNewTokens: number) => Promise<string>;

/** multilingual-e5 espera os prefixos "query: " e "passage: ". */
export function createEmbedder(modelId: string): Embedder {
  let extractor: Promise<any> | null = null;
  return async (texts, kind) => {
    extractor ??= (async () => {
      const { pipeline } = await import("../lib/transformers.js");
      const started = Date.now();
      const p = await pipeline("feature-extraction", modelId, { dtype: "q8", device: "cpu" });
      logger.info(`Modelo de embeddings ${modelId} carregado em ${Date.now() - started} ms`);
      return p;
    })().catch((e) => {
      extractor = null;
      throw e;
    });
    const model = await extractor;
    const out: number[][] = [];
    // Lotes pequenos para limitar o pico de memória.
    for (let i = 0; i < texts.length; i += 16) {
      const batch = texts.slice(i, i + 16).map((t) => `${kind}: ${t}`);
      const tensor = await model(batch, { pooling: "mean", normalize: true });
      out.push(...(tensor.tolist() as number[][]));
    }
    return out;
  };
}

export function createGenerator(modelId: string): Generator {
  let generator: Promise<any> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  return (messages, maxNewTokens) => {
    // Uma geração por vez: o LLM é o passo mais pesado em CPU.
    const run = queue.then(async () => {
      generator ??= (async () => {
        const { pipeline } = await import("../lib/transformers.js");
        const started = Date.now();
        const p = await pipeline("text-generation", modelId, { dtype: "q4", device: "cpu" });
        logger.info(`LLM ${modelId} carregado em ${Date.now() - started} ms`);
        return p;
      })().catch((e) => {
        generator = null;
        throw e;
      });
      const model = await generator;
      const output = await model(messages, { max_new_tokens: maxNewTokens, do_sample: false, repetition_penalty: 1.1 });
      const conversation = output[0].generated_text as ChatMessage[];
      return conversation.at(-1)?.content?.trim() ?? "";
    });
    queue = run.catch(() => undefined);
    return run;
  };
}
