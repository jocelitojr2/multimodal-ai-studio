/** Teste manual da tradução com os modelos reais: npx tsx src/scripts/smokeTranslate.ts */
import { createTranslator } from "../services/translator.js";
const t = createTranslator();
const text = "A man riding a bike down a city street next to parked cars.";
for (const lang of ["pt", "es", "fr", "de", "it", "pt"]) {
  const r = await t.translate(text, lang);
  console.log(lang, r.elapsedMs + "ms", "|", r.text);
}
console.log("rss MB", Math.round(process.memoryUsage().rss / 1e6));
