/** Chat com a base de conhecimento (RAG): pergunta → trechos recuperados → resposta com fontes. */
import { BookOpen, Bot, FileText, Send, User, Volume2 } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErrorBox, Loading } from "@/components/StatusLine";
import { api, errorMessage, type RagResponse } from "@/lib/api";
import { formatMs } from "@/lib/utils";

interface Message {
  id: number;
  role: "user" | "assistant";
  text: string;
  meta?: RagResponse;
}

const SUGGESTIONS = [
  "Qual é o contraste mínimo exigido pela WCAG no nível AA?",
  "O que é audiodescrição?",
  "Como o RAG reduz alucinações?",
  "Quais modelos o Multimodal AI Studio usa?",
];

const MODE_LABEL: Record<RagResponse["mode"], string> = {
  generative: "resposta gerada",
  extractive: "trechos da base",
  no_context: "sem contexto",
};

export function RagChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => {
    // Chaves: em navegadores novos scrollIntoView devolve uma Promise, que não pode ser retorno do efeito.
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, loading]);
  useEffect(() => () => void (audioUrl && URL.revokeObjectURL(audioUrl)), [audioUrl]);

  const ask = async (q: string) => {
    const text = q.trim();
    if (text.length < 3 || loading) return;
    setMessages((m) => [...m, { id: nextId.current++, role: "user", text }]);
    setQuestion("");
    setLoading(true);
    setError(null);
    try {
      const res = await api.rag(text);
      setMessages((m) => [...m, { id: nextId.current++, role: "assistant", text: res.answer, meta: res }]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const speak = async (msg: Message) => {
    setSpeaking(msg.id);
    try {
      const clean = msg.text.replace(/\[\d+\]/g, "").slice(0, 600);
      const res = await api.tts(clean, "pt");
      setAudioUrl(res.url);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSpeaking(null);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(question);
  };

  return (
    <Card className="mx-auto max-w-3xl">
      <CardHeader>
        <CardTitle>
          <BookOpen className="size-5 text-primary" aria-hidden /> Base de conhecimento: acessibilidade digital e IA
        </CardTitle>
        <CardDescription>
          RAG no backend: busca semântica com multilingual-e5-small e resposta com Qwen2.5-Instruct, sempre citando as fontes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-h-[28rem] min-h-48 space-y-4 overflow-y-auto rounded-lg border bg-background/40 p-4" aria-live="polite">
          {messages.length === 0 && !loading && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Experimente uma destas perguntas:</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <Button key={s} variant="outline" size="sm" className="h-auto py-1.5 whitespace-normal text-left" onClick={() => ask(s)}>
                    {s}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className="flex gap-3">
              <div className={`grid size-8 shrink-0 place-items-center rounded-full ${m.role === "user" ? "bg-secondary" : "bg-primary/15 text-primary"}`}>
                {m.role === "user" ? <User className="size-4" aria-hidden /> : <Bot className="size-4" aria-hidden />}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <p className="sr-only">{m.role === "user" ? "Você perguntou:" : "Resposta:"}</p>
                <p className="leading-relaxed whitespace-pre-line">{m.text}</p>
                {m.meta && (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={m.meta.mode === "generative" ? "default" : "secondary"}>{MODE_LABEL[m.meta.mode]}</Badge>
                      <Badge variant="outline">{formatMs(m.meta.elapsedMs)}</Badge>
                      {m.meta.model && <Badge variant="outline">{m.meta.model}</Badge>}
                      <Button variant="ghost" size="sm" onClick={() => speak(m)} disabled={speaking !== null}>
                        <Volume2 /> {speaking === m.id ? "Gerando áudio..." : "Ouvir"}
                      </Button>
                    </div>
                    {m.meta.sources.length > 0 && (
                      <details className="rounded-md border p-3 text-sm">
                        <summary className="cursor-pointer font-medium">Fontes ({m.meta.sources.length})</summary>
                        <ol className="mt-3 space-y-3">
                          {m.meta.sources.map((s) => (
                            <li key={s.ref} className="space-y-1">
                              <p className="flex items-start gap-2 font-medium">
                                <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                                <span>
                                  [{s.ref}] {s.title} · {s.section}{" "}
                                  <Badge variant="outline" className="ml-1 align-middle">similaridade {s.score.toFixed(2)}</Badge>
                                </span>
                              </p>
                              <p className="text-muted-foreground">{s.excerpt}</p>
                            </li>
                          ))}
                        </ol>
                      </details>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
          {loading && <Loading>Buscando na base e gerando a resposta (o primeiro uso carrega o modelo)...</Loading>}
          <div ref={endRef} />
        </div>

        {audioUrl && <audio controls autoPlay src={audioUrl} className="w-full" aria-label="Resposta em áudio" />}
        {error && <ErrorBox message={error} />}

        <form onSubmit={onSubmit} className="flex gap-2">
          <label htmlFor="question" className="sr-only">
            Sua pergunta
          </label>
          <Input
            id="question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Pergunte sobre acessibilidade digital, WCAG, TTS, RAG..."
            maxLength={500}
            disabled={loading}
          />
          <Button type="submit" disabled={loading || question.trim().length < 3}>
            <Send /> Perguntar
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
