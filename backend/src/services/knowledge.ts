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
  hash.update(`v2:${chunkSize}:${chunkOverlap}`); // muda quando a estratégia de divisão muda
  const chunks: KnowledgeChunk[] = [];

  for (const file of files) {
    const content = (await readFile(path.join(dir, file), "utf8")).replace(/\r\n/g, "\n");
    hash.update(file).update(content);
    const title = content.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? file.replace(/\.md$/, "");
    // 1º divide por seção ("## "): cada trecho fala de um só assunto, o que melhora a busca.
    // Seções longas são subdivididas pelo MarkdownTextSplitter do LangChain, com sobreposição.
    const sections = content.split(/^(?=##\s)/m);
    let i = 0;
    for (const section of sections) {
      const heading = section.match(/^##+\s+(.+)$/m)?.[1]?.trim() ?? title;
      const body = section.replace(/^#{1,6}\s.*$/gm, "").trim();
      if (!body) continue;
      const pieces = body.length <= chunkSize ? [body] : await splitter.splitText(body);
      for (const piece of pieces) {
        chunks.push({ id: `${file}#${i++}`, source: file, title, section: heading, text: piece.trim() });
      }
    }
  }
  return { hash: hash.digest("hex").slice(0, 16), documents: files.length, chunks };
}
