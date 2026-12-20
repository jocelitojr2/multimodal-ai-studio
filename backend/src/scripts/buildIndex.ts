/** Gera (ou valida) o índice vetorial da base de conhecimento: npm run index */
import { config } from "../config.js";
import { createEmbedder } from "../services/models.js";
import { createRagService } from "../services/ragService.js";

const rag = createRagService(config.rag, createEmbedder(config.rag.embedModel), null);
await rag.init();
console.log(rag.status());
console.table(rag.documents());
