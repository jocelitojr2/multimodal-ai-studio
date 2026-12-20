/** Busca vetorial em memória com persistência em JSON (adequada para bases pequenas/médias). */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { KnowledgeChunk } from "./knowledge.js";

export interface IndexedChunk extends KnowledgeChunk {
  embedding: number[];
}

export interface IndexFile {
  model: string;
  hash: string;
  createdAt: string;
  documents: number;
  chunks: IndexedChunk[];
}

export interface SearchHit {
  chunk: IndexedChunk;
  score: number;
}

/** Similaridade de cosseno (os vetores já vêm normalizados, mas não dependemos disso). */
export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export class VectorStore {
  constructor(public readonly index: IndexFile) {}

  search(query: ArrayLike<number>, topK: number): SearchHit[] {
    return this.index.chunks
      .map((chunk) => ({ chunk, score: cosine(query, chunk.embedding) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  static async load(file: string): Promise<IndexFile | null> {
    try {
      return JSON.parse(await readFile(file, "utf8")) as IndexFile;
    } catch {
      return null;
    }
  }

  async save(file: string) {
    await mkdir(path.dirname(file), { recursive: true });
    // Arredonda para 5 casas: arquivo ~3x menor sem perda prática de qualidade.
    const compact = {
      ...this.index,
      chunks: this.index.chunks.map((c) => ({ ...c, embedding: c.embedding.map((v) => Math.round(v * 1e5) / 1e5) })),
    };
    await writeFile(file, JSON.stringify(compact));
  }
}
