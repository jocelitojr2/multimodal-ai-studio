import { describe, expect, it, vi } from "vitest";
import { AsyncLruCache } from "../lib/lruCache.js";

describe("AsyncLruCache", () => {
  it("compartilha carregamentos simultâneos e descarta o menos usado", async () => {
    const evicted = vi.fn();
    const cache = new AsyncLruCache<string>(2, evicted);
    const loader = vi.fn(async () => "a");
    await Promise.all([cache.get("a", loader), cache.get("a", loader)]);
    expect(loader).toHaveBeenCalledTimes(1);

    await cache.get("b", async () => "b");
    await cache.get("a", loader); // "a" volta a ser o mais recente
    await cache.get("c", async () => "c");
    await new Promise((r) => setTimeout(r, 0));
    expect(cache.keys()).toEqual(["a", "c"]);
    expect(evicted).toHaveBeenCalledWith("b", "b");
  });

  it("não guarda falhas de carregamento", async () => {
    const cache = new AsyncLruCache<string>(2);
    await expect(cache.get("x", async () => Promise.reject(new Error("rede")))).rejects.toThrow("rede");
    await expect(cache.get("x", async () => "ok")).resolves.toBe("ok");
  });
});
