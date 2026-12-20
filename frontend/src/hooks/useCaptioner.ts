/** Hook que conversa com o Web Worker de legendas e expõe estado de carregamento/progresso. */
import { useCallback, useEffect, useRef, useState } from "react";
import type { WorkerRequest, WorkerResponse } from "@/workers/caption.worker";

export type CaptionerStatus = "idle" | "loading" | "ready" | "working" | "error";

export function useCaptioner() {
  const workerRef = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, { resolve: (v: { text: string; elapsedMs: number }) => void; reject: (e: Error) => void }>());
  const nextId = useRef(1);
  const files = useRef(new Map<string, number>());
  const [status, setStatus] = useState<CaptionerStatus>("idle");
  const [progress, setProgress] = useState(0);
  const [device, setDevice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const getWorker = useCallback(() => {
    if (workerRef.current) return workerRef.current;
    const worker = new Worker(new URL("../workers/caption.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.type === "progress") {
        files.current.set(msg.file, msg.progress);
        const values = [...files.current.values()];
        setProgress(values.reduce((a, b) => a + b, 0) / values.length);
      } else if (msg.type === "ready") {
        setDevice(msg.device);
        setProgress(100);
        setStatus((s) => (s === "loading" ? "ready" : s));
      } else if (msg.type === "result") {
        pending.current.get(msg.id)?.resolve({ text: msg.text, elapsedMs: msg.elapsedMs });
        pending.current.delete(msg.id);
        setStatus("ready");
      } else if (msg.type === "error") {
        setError(msg.message);
        setStatus("error");
        if (msg.id !== undefined) {
          pending.current.get(msg.id)?.reject(new Error(msg.message));
          pending.current.delete(msg.id);
        }
      }
    };
    worker.onerror = (e) => {
      setError(e.message || "Falha no worker de legendas.");
      setStatus("error");
    };
    workerRef.current = worker;
    return worker;
  }, []);

  const preload = useCallback(() => {
    setStatus((s) => (s === "idle" || s === "error" ? "loading" : s));
    setError(null);
    getWorker().postMessage({ type: "load" } satisfies WorkerRequest);
  }, [getWorker]);

  const caption = useCallback(
    (image: Blob) =>
      new Promise<{ text: string; elapsedMs: number }>((resolve, reject) => {
        const id = nextId.current++;
        pending.current.set(id, { resolve, reject });
        setError(null);
        setStatus((s) => (s === "ready" ? "working" : "loading"));
        getWorker().postMessage({ type: "caption", id, image } satisfies WorkerRequest);
      }),
    [getWorker],
  );

  useEffect(() => () => workerRef.current?.terminate(), []);

  return { status, progress, device, error, preload, caption };
}
