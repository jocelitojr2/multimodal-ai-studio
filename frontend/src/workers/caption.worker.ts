/// <reference lib="webworker" />
/**
 * Legenda de imagens no navegador com Transformers.js, num Web Worker para não travar a interface.
 * Modelo: Xenova/vit-gpt2-image-captioning (ViT + GPT-2, ONNX). WebGPU quando houver, senão WASM (CPU).
 */
import { env, pipeline, RawImage, type ImageToTextPipeline } from "@huggingface/transformers";

env.allowLocalModels = false; // modelos vêm do Hugging Face e ficam no cache do navegador
// Runtime WASM servido pelo próprio app (copiado por scripts/copy-ort.mjs), sem CDN externo.
env.backends.onnx.wasm!.wasmPaths = `${self.location.origin}/ort/`;

const MODEL_ID = "Xenova/vit-gpt2-image-captioning";
const MAX_SIDE = 384; // o ViT usa 224 px; reduzir antes economiza memória e tempo

export type WorkerRequest = { type: "load" } | { type: "caption"; id: number; image: Blob };
export type WorkerResponse =
  | { type: "progress"; file: string; progress: number }
  | { type: "ready"; device: string; loadMs: number }
  | { type: "result"; id: number; text: string; elapsedMs: number }
  | { type: "error"; id?: number; message: string };

const post = (msg: WorkerResponse) => self.postMessage(msg);

let captioner: Promise<{ pipe: ImageToTextPipeline; device: string }> | null = null;

async function createPipe(device: "webgpu" | "wasm") {
  // O cast evita a inferência de tipos gigante do pipeline() genérico.
  const create = pipeline as unknown as (task: string, model: string, options: object) => Promise<ImageToTextPipeline>;
  return await create("image-to-text", MODEL_ID, {
    device,
    dtype: device === "webgpu" ? "fp32" : "q8",
    progress_callback: (p: { status: string; file?: string; progress?: number }) => {
      if (p.status === "progress" && p.file) post({ type: "progress", file: p.file, progress: p.progress ?? 0 });
    },
  });
}

function load() {
  captioner ??= (async () => {
    const started = performance.now();
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    const hasWebGPU = !!(await gpu?.requestAdapter().catch(() => null));
    let device: "webgpu" | "wasm" = hasWebGPU ? "webgpu" : "wasm";
    let pipe: ImageToTextPipeline;
    try {
      pipe = await createPipe(device);
    } catch (error) {
      if (device !== "webgpu") throw error;
      device = "wasm"; // WebGPU instável: volta para CPU
      pipe = await createPipe(device);
    }
    post({ type: "ready", device, loadMs: Math.round(performance.now() - started) });
    return { pipe, device };
  })().catch((error) => {
    captioner = null;
    throw error;
  });
  return captioner;
}

async function toRawImage(blob: Blob) {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return RawImage.fromBlob(await canvas.convertToBlob({ type: "image/png" }));
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === "load") {
      await load();
      return;
    }
    const { pipe } = await load();
    const started = performance.now();
    const image = await toRawImage(msg.image);
    const output = (await pipe(image, { max_new_tokens: 30 } as never)) as Array<{ generated_text: string }>;
    const text = output[0]?.generated_text?.trim() ?? "";
    post({ type: "result", id: msg.id, text: capitalize(text), elapsedMs: Math.round(performance.now() - started) });
  } catch (error) {
    post({ type: "error", id: "id" in msg ? msg.id : undefined, message: (error as Error).message ?? String(error) });
  }
};

function capitalize(text: string) {
  const t = text.replace(/\s+/g, " ").trim();
  return t ? `${t[0].toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? "" : "."}` : t;
}
