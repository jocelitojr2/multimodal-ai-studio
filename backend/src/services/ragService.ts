/**
 * RAG (Retrieval-Augmented Generation) sobre a base de conhecimento local:
 * 1) recupera os trechos mais parecidos com a pergunta (embeddings + cosseno);
 * 2) gera a resposta com um LLM pequeno usando só esses trechos como contexto;
 * 3) devolve a resposta com as fontes citadas.
 */
import { logger } from "../lib/logger.js";
import { HttpError } from "../lib/httpError.js";
import { loadKnowledge } from "./knowledge.js";
import type { ChatMessage, Embedder, Generator } from "./models.js";
import { type IndexFile, type SearchHit, VectorStore } from "./vectorStore.js";

export interface RagOptions {
  knowledgeDir: string;
  indexPath: string;
  embedModel: string;
  llmModel: string;
  llmEnabled: boolean;
  topK: number;
  minScore: number;
  maxNewTokens: number;
  chunkSize: number;
  chunkOverlap: number;
}

export interface RagSource {
  ref: number;
  title: string;
  section: string;
  source: string;
  score: number;
  excerpt: string;
}

export interface RagAnswer {
  answer: string;
  mode: "generative" | "extractive" | "no_context";
  sources: RagSource[];
  model: string | null;
  elapsedMs: number;
}

export interface RagStatus {
  ready: boolean;
  documents: number;
  chunks: number;
  llm: string | null;
  error?: string;
}

export interface RagService {
  init(): Promise<void>;
  status(): RagStatus;
  documents(): Array<{ source: string; title: string; chunks: number }>;
  query(question: string): Promise<RagAnswer>;
}

const SYSTEM_PROMPT = `Você é o assistente do Multimodal AI Studio, especialista em acessibilidade digital e inteligência artificial.
Responda em português do Brasil, em no máximo 4 frases, usando SOMENTE os fatos do CONTEXTO.
Os trechos estão em ordem de relevância: baseie a resposta principalmente no trecho [1].
Prefira reaproveitar as frases do contexto em vez de reescrever com suas palavras, e não misture informações de trechos sobre assuntos diferentes.
Se o contexto não tiver a resposta, diga exatamente: "Não encontrei essa informação na base de conhecimento."`;

export function createRagService(opts: RagOptions, embed: Embedder, generate: Generator | null): RagService {
  let store: VectorStore | null = null;
  let initError: string | undefined;
  let initPromise: Promise<void> | null = null;

  const buildOrLoad = async () => {
    const kb = await loadKnowledge(opts.knowledgeDir, opts.chunkSize, opts.chunkOverlap);
    if (kb.chunks.length === 0) throw new Error(`Nenhum arquivo .md em ${opts.knowledgeDir}`);
    const cached = await VectorStore.load(opts.indexPath);
    if (cached && cached.hash === kb.hash && cached.model === opts.embedModel) {
      store = new VectorStore(cached);
      logger.info(`Índice RAG carregado do disco: ${cached.chunks.length} trechos de ${cached.documents} documentos`);
      return;
    }
    const started = Date.now();
    logger.info(`Gerando índice RAG para ${kb.chunks.length} trechos ...`);
    const vectors = await embed(
      kb.chunks.map((c) => `${c.title} - ${c.section}\n${c.text}`),
      "passage",
    );
    const index: IndexFile = {
      model: opts.embedModel,
      hash: kb.hash,
      createdAt: new Date().toISOString(),
      documents: kb.documents,
      chunks: kb.chunks.map((c, i) => ({ ...c, embedding: vectors[i] })),
    };
    store = new VectorStore(index);
    await store.save(opts.indexPath);
    logger.info(`Índice RAG salvo em ${opts.indexPath} (${Date.now() - started} ms)`);
  };

  const toSources = (hits: SearchHit[]): RagSource[] =>
    hits.map((h, i) => {
      const plain = h.chunk.text.replace(/^#+\s.*$/gm, "").replace(/\s+/g, " ").trim();
      return {
        ref: i + 1,
        title: h.chunk.title,
        section: h.chunk.section,
        source: h.chunk.source,
        score: Math.round(h.score * 1000) / 1000,
        excerpt: plain.length > 320 ? `${plain.slice(0, 320).trimEnd()}…` : plain,
      };
    });

  const extractive = (hits: SearchHit[]) =>
    hits
      .slice(0, 2)
      .map((h, i) => `[${i + 1}] ${h.chunk.text.replace(/^#+\s.*$/gm, "").replace(/\s+/g, " ").trim()}`)
      .join("\n\n");

  return {
    init() {
      initPromise ??= buildOrLoad().catch((error) => {
        initError = (error as Error).message;
        initPromise = null; // permite nova tentativa
        logger.error("Falha ao preparar o RAG:", initError);
        throw error;
      });
      return initPromise;
    },

    status() {
      return {
        ready: store !== null,
        documents: store?.index.documents ?? 0,
        chunks: store?.index.chunks.length ?? 0,
        llm: opts.llmEnabled ? opts.llmModel : null,
        ...(initError && !store ? { error: initError } : {}),
      };
    },

    documents() {
      const map = new Map<string, { source: string; title: string; chunks: number }>();
      for (const c of store?.index.chunks ?? []) {
        const entry = map.get(c.source) ?? { source: c.source, title: c.title, chunks: 0 };
        entry.chunks++;
        map.set(c.source, entry);
      }
      return [...map.values()];
    },

    async query(question) {
      const started = Date.now();
      if (!store) {
        try {
          await this.init();
        } catch {
          throw new HttpError(503, "rag_unavailable", `A base de conhecimento não está pronta: ${initError ?? "erro desconhecido"}.`);
        }
      }
      const [queryVector] = await embed([question], "query");
      const hits = store!.search(queryVector, opts.topK).filter((h) => h.score >= opts.minScore);

      if (hits.length === 0) {
        return {
          answer: "Não encontrei essa informação na base de conhecimento. Tente perguntar sobre acessibilidade digital, WCAG, legendas, audiodescrição, leitores de tela ou os modelos de IA usados no projeto.",
          mode: "no_context",
          sources: [],
          model: null,
          elapsedMs: Date.now() - started,
        };
      }

      const sources = toSources(hits);
      if (!generate || !opts.llmEnabled) {
        return { answer: extractive(hits), mode: "extractive", sources, model: null, elapsedMs: Date.now() - started };
      }

      const context = hits.map((h, i) => `[${i + 1}] (${h.chunk.title} - ${h.chunk.section})\n${h.chunk.text}`).join("\n\n");
      const messages: ChatMessage[] = [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `CONTEXTO:\n${context}\n\nPERGUNTA: ${question}` },
      ];
      try {
        const answer = await generate(messages, opts.maxNewTokens);
        return {
          answer: answer || extractive(hits),
          mode: answer ? "generative" : "extractive",
          sources,
          model: answer ? opts.llmModel : null,
          elapsedMs: Date.now() - started,
        };
      } catch (error) {
        // Degradação elegante: sem LLM, ainda devolvemos os trechos relevantes.
        logger.warn("LLM falhou, usando resposta extrativa:", (error as Error).message);
        return { answer: extractive(hits), mode: "extractive", sources, model: null, elapsedMs: Date.now() - started };
      }
    },
  };
}
