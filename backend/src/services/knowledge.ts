/** Leitura e divisão da base de conhecimento (arquivos Markdown) em trechos para o RAG. */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { MarkdownTextSplitter } from "@langchain/textsplitters";

export interface KnowledgeChunk {
  id: string;
  source: string; // nome do arquivo
  title: string; // título do documento (primeiro "# ")
  section: string; // último subtítulo antes do trecho
  text: string;
}

export interface KnowledgeBase {
  hash: string;
  documents: number;
  chunks: KnowledgeChunk[];
}

export async function loadKnowledge(dir: string, chunkSize: number, chunkOverlap: number): Promise<KnowledgeBase> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".md")).sort();
  const splitter = new MarkdownTextSplitter({ chunkSize, chunkOverlap });
  const hash = createHash("sha256");
  hash.update(`${chunkSize}:${chunkOverlap}`);
  const chunks: KnowledgeChunk[] = [];

  for (const file of files) {
    const content = (await readFile(path.join(dir, file), "utf8")).replace(/\r\n/g, "\n");
    hash.update(file).update(content);
    const title = content.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? file.replace(/\.md$/, "");
    const pieces = await splitter.splitText(content);
    pieces.forEach((piece, i) => {
      // Seção: último "## " que aparece antes (ou dentro) do trecho.
      const before = content.slice(0, content.indexOf(piece) + piece.length);
      const headings = [...before.matchAll(/^##+\s+(.+)$/gm)];
      chunks.push({
        id: `${file}#${i}`,
        source: file,
        title,
        section: headings.at(-1)?.[1]?.trim() ?? title,
        text: piece.trim(),
      });
    });
  }
  return { hash: hash.digest("hex").slice(0, 16), documents: files.length, chunks };
}
