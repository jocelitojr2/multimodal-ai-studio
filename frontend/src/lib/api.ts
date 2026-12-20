/** Cliente da API do backend (todas as rotas passam por /api). */

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const BASE = import.meta.env.VITE_API_URL ?? "";

async function request(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<Response> {
  const { timeoutMs = 120_000, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...rest,
      headers: { "Content-Type": "application/json", ...rest.headers },
      signal: rest.signal ?? AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if ((error as Error).name === "TimeoutError") throw new ApiError(504, "timeout", "O servidor demorou demais para responder.");
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError(0, "network", "Não foi possível falar com o backend. Ele está rodando?");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    throw new ApiError(res.status, body.error ?? "http_error", body.message ?? `Erro ${res.status} no servidor.`);
  }
  return res;
}

export interface Language {
  code: string;
  name: string;
  model: string | null;
}

export interface TranslationResponse {
  text: string;
  source: string;
  target: string;
  model: string | null;
  elapsedMs: number;
}

export interface TtsResponse {
  url: string;
  blob: Blob;
  engine: string | null;
  model: string | null;
  elapsedSeconds: number | null;
  durationSeconds: number | null;
}

export interface RagSource {
  ref: number;
  title: string;
  section: string;
  source: string;
  score: number;
  excerpt: string;
}

export interface RagResponse {
  answer: string;
  mode: "generative" | "extractive" | "no_context";
  sources: RagSource[];
  model: string | null;
  elapsedMs: number;
}

export interface HealthResponse {
  status: string;
  services: { backend: string; tts: string };
  rag: { ready: boolean; documents: number; chunks: number; llm: string | null; error?: string };
}

const num = (v: string | null) => (v ? Number(v) : null);

export const api = {
  health: async (): Promise<HealthResponse> => (await request("/api/health", { timeoutMs: 10_000 })).json(),

  languages: async (): Promise<Language[]> => (await (await request("/api/translate/languages")).json()).languages,

  translate: async (text: string, target: string): Promise<TranslationResponse> =>
    (await request("/api/translate", { method: "POST", body: JSON.stringify({ text, target }) })).json(),

  tts: async (text: string, language: string, engine?: string): Promise<TtsResponse> => {
    const res = await request("/api/tts", {
      method: "POST",
      body: JSON.stringify({ text, language, engine }),
      timeoutMs: 300_000,
    });
    const blob = await res.blob();
    return {
      url: URL.createObjectURL(blob),
      blob,
      engine: res.headers.get("x-tts-engine"),
      model: res.headers.get("x-tts-model"),
      elapsedSeconds: num(res.headers.get("x-tts-elapsed-seconds")),
      durationSeconds: num(res.headers.get("x-audio-duration-seconds")),
    };
  },

  rag: async (question: string): Promise<RagResponse> =>
    (await request("/api/rag/query", { method: "POST", body: JSON.stringify({ question }), timeoutMs: 300_000 })).json(),

  ragSources: async () => (await request("/api/rag/sources")).json(),
};

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : error instanceof Error ? error.message : "Erro inesperado.";
