/**
 * Tradução com modelos MarianMT (Helsinki-NLP / OPUS-MT) convertidos para ONNX.
 * A legenda gerada no navegador está em inglês, então todos os pares partem do inglês.
 * Fontes: https://huggingface.co/Helsinki-NLP  ·  https://huggingface.co/Xenova
 */
import { config } from "../config.js";
import { HttpError } from "../lib/httpError.js";
import { logger } from "../lib/logger.js";
import { AsyncLruCache } from "../lib/lruCache.js";
import { splitIntoChunks } from "../lib/text.js";

export interface LanguageInfo {
  code: string;
  name: string;
  model: string | null;
  /** Token de idioma exigido por modelos multilíngues (ex.: en-ROMANCE). */
  prefix?: string;
}

export const LANGUAGES: Record<string, LanguageInfo> = {
  en: { code: "en", name: "Inglês (original)", model: null },
  pt: { code: "pt", name: "Português (Brasil)", model: "Xenova/opus-mt-en-ROMANCE", prefix: ">>pt_BR<< " },
  es: { code: "es", name: "Espanhol", model: "Xenova/opus-mt-en-es" },
  fr: { code: "fr", name: "Francês", model: "Xenova/opus-mt-en-fr" },
  de: { code: "de", name: "Alemão", model: "Xenova/opus-mt-en-de" },
  it: { code: "it", name: "Italiano", model: "Xenova/opus-mt-en-it" },
};

export interface TranslationResult {
  text: string;
  source: string;
  target: string;
  model: string | null;
  elapsedMs: number;
}

export interface Translator {
  languages(): LanguageInfo[];
  translate(text: string, target: string): Promise<TranslationResult>;
}

type TranslateFn = (inputs: string[]) => Promise<string[]>;
type ModelLoader = (modelId: string) => Promise<{ run: TranslateFn; dispose?: () => Promise<void> }>;

/** Carrega um pipeline de tradução do Transformers.js com pesos quantizados (q8). */
const defaultLoader: ModelLoader = async (modelId) => {
  const { pipeline } = await import("../lib/transformers.js");
  const started = Date.now();
  const translator = await pipeline("translation", modelId, { dtype: "q8", device: "cpu" });
  logger.info(`Modelo de tradução ${modelId} carregado em ${Date.now() - started} ms`);
  return {
    run: async (inputs) => {
      const output = (await translator(inputs, { max_new_tokens: 512 } as never)) as Array<{ translation_text: string }>;
      return output.map((o) => o.translation_text);
    },
    dispose: () => translator.dispose(),
  };
};

export function createTranslator(loader: ModelLoader = defaultLoader): Translator {
  const cache = new AsyncLruCache<Awaited<ReturnType<ModelLoader>>>(
    config.translation.maxLoadedModels,
    async (key, model) => {
      logger.info(`Liberando modelo de tradução ${key} da memória`);
      await model.dispose?.();
    },
  );

  return {
    languages: () => Object.values(LANGUAGES),

    async translate(text, target) {
      const lang = LANGUAGES[target];
      if (!lang) {
        throw new HttpError(422, "unsupported_language", `Idioma '${target}' não suportado. Use: ${Object.keys(LANGUAGES).join(", ")}.`);
      }
      const started = Date.now();
      if (!lang.model) {
        return { text, source: "en", target, model: null, elapsedMs: 0 };
      }
      const model = await cache.get(lang.model, () => loader(lang.model!));
      const chunks = splitIntoChunks(text, 400).map((c) => `${lang.prefix ?? ""}${c}`);
      const translated = await model.run(chunks);
      return {
        text: translated.join(" ").trim(),
        source: "en",
        target,
        model: lang.model,
        elapsedMs: Date.now() - started,
      };
    },
  };
}
