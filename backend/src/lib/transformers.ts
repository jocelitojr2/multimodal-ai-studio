/** Configuração única do Transformers.js no Node (cache local dos modelos, só ONNX em CPU). */
import { env } from "@huggingface/transformers";
import { config } from "../config.js";

env.cacheDir = config.modelsCacheDir;
env.allowLocalModels = false;

export * from "@huggingface/transformers";
