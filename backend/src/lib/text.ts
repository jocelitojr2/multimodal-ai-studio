/** Divide o texto em frases e agrupa até um tamanho máximo (os modelos têm limite de tokens). */
export function splitIntoChunks(text: string, maxLen = 400): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?;])\s+/);
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    const pieces = sentence.length <= maxLen ? [sentence] : splitByWords(sentence, maxLen);
    for (const piece of pieces) {
      if (current && current.length + 1 + piece.length > maxLen) {
        chunks.push(current);
        current = piece;
      } else {
        current = current ? `${current} ${piece}` : piece;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function splitByWords(sentence: string, maxLen: number): string[] {
  const parts: string[] = [];
  let current = "";
  for (const word of sentence.split(" ")) {
    if (current && current.length + 1 + word.length > maxLen) {
      parts.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) parts.push(current);
  return parts;
}
