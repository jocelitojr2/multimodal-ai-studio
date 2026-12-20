import { Activity, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useHealth } from "@/hooks/useHealth";

function Dot({ ok }: { ok: boolean | null }) {
  return (
    <span
      aria-hidden
      className={`size-2 rounded-full ${ok === null ? "bg-muted-foreground" : ok ? "bg-success" : "bg-destructive"}`}
    />
  );
}

export function Header() {
  const { health, offline } = useHealth();
  const backend = offline ? false : health ? true : null;
  const tts = offline ? false : health ? health.services.tts === "ok" : null;
  const rag = offline ? false : health ? health.rag.ready : null;
  const label = (ok: boolean | null) => (ok === null ? "verificando" : ok ? "online" : "indisponível");

  return (
    <header className="border-b bg-background/60 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary">
            <Sparkles className="size-5" aria-hidden />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Multimodal AI Studio</h1>
            <p className="text-xs text-muted-foreground">Imagem → legenda → tradução → áudio, com RAG. Tudo em CPU com modelos públicos.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2" aria-label="Estado dos serviços">
          <Activity className="size-4 text-muted-foreground" aria-hidden />
          <Badge variant="outline"><Dot ok={backend} /> Backend: {label(backend)}</Badge>
          <Badge variant="outline"><Dot ok={tts} /> Áudio: {label(tts)}</Badge>
          <Badge variant="outline">
            <Dot ok={rag} /> RAG: {rag && health ? `${health.rag.chunks} trechos` : label(rag)}
          </Badge>
        </div>
      </div>
    </header>
  );
}
