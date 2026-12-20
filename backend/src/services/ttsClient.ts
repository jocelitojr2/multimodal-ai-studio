/** Cliente HTTP do microsserviço Python/Flask de síntese de fala. */
import { config } from "../config.js";
import { HttpError } from "../lib/httpError.js";

export interface TtsAudio {
  audio: Buffer;
  contentType: string;
  headers: Record<string, string>;
}

export interface TtsClient {
  synthesize(text: string, language: string, engine?: string): Promise<TtsAudio>;
  voices(): Promise<unknown>;
  health(): Promise<boolean>;
}

const FORWARDED_HEADERS = ["x-tts-engine", "x-tts-model", "x-tts-elapsed-seconds", "x-audio-duration-seconds"];

export function createTtsClient(baseUrl = config.ttsUrl, timeoutMs = config.ttsTimeoutMs): TtsClient {
  const call = async (path: string, init?: RequestInit, timeout = timeoutMs) => {
    try {
      return await fetch(`${baseUrl}${path}`, { ...init, signal: AbortSignal.timeout(timeout) });
    } catch (error) {
      const name = (error as Error).name;
      if (name === "TimeoutError" || name === "AbortError") {
        throw new HttpError(504, "tts_timeout", "O serviço de áudio demorou demais para responder.");
      }
      throw new HttpError(503, "tts_unavailable", "O serviço de áudio (tts-service) está fora do ar.");
    }
  };

  return {
    async synthesize(text, language, engine) {
      const res = await call("/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language, engine }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        throw new HttpError(res.status, body.error ?? "tts_error", body.message ?? "Falha ao gerar o áudio.");
      }
      const headers: Record<string, string> = {};
      for (const name of FORWARDED_HEADERS) {
        const value = res.headers.get(name);
        if (value) headers[name] = value;
      }
      return {
        audio: Buffer.from(await res.arrayBuffer()),
        contentType: res.headers.get("content-type") ?? "audio/wav",
        headers,
      };
    },

    async voices() {
      const res = await call("/voices", undefined, 5_000);
      return res.json();
    },

    async health() {
      try {
        const res = await call("/health", undefined, 3_000);
        return res.ok;
      } catch {
        return false;
      }
    },
  };
}
