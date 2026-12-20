import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, errorMessage } from "./api";
import { formatMs } from "./utils";

afterEach(() => vi.unstubAllGlobals());

describe("api", () => {
  it("converte erro JSON do backend em ApiError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "unsupported_language", message: "Idioma 'xx' não suportado." }), { status: 422 })));
    const error = await api.translate("hi", "xx").catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(errorMessage(error)).toBe("Idioma 'xx' não suportado.");
  });

  it("explica quando o backend está fora do ar", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    const error = await api.health().catch((e) => e);
    expect(error.code).toBe("network");
  });

  it("lê os metadados do áudio dos cabeçalhos", async () => {
    vi.stubGlobal("URL", { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Blob(["RIFF"]), {
      headers: { "content-type": "audio/wav", "x-tts-engine": "mms", "x-audio-duration-seconds": "3.50" },
    })));
    const res = await api.tts("Olá", "pt");
    expect(res).toMatchObject({ url: "blob:x", engine: "mms", durationSeconds: 3.5 });
  });
});

describe("formatMs", () => {
  it("formata milissegundos e segundos", () => {
    expect(formatMs(850)).toBe("850 ms");
    expect(formatMs(12_800)).toBe("12.8 s");
  });
});
