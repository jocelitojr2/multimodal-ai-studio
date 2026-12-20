/**
 * Fluxo principal: imagem → legenda (navegador) → tradução (Node) → áudio (Flask).
 * Cada etapa tem estado próprio de carregamento e erro, e pode ser refeita isoladamente.
 */
import { AudioLines, Captions, Download, ImageIcon, Languages, Play, Wand2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ErrorBox, Loading } from "@/components/StatusLine";
import { useCaptioner } from "@/hooks/useCaptioner";
import { api, errorMessage, type Language, type TranslationResponse, type TtsResponse } from "@/lib/api";
import { formatMs } from "@/lib/utils";
import { ImageUpload } from "./ImageUpload";

const FALLBACK_LANGUAGES: Language[] = [
  { code: "pt", name: "Português (Brasil)", model: "Xenova/opus-mt-en-ROMANCE" },
  { code: "es", name: "Espanhol", model: "Xenova/opus-mt-en-es" },
  { code: "fr", name: "Francês", model: "Xenova/opus-mt-en-fr" },
  { code: "de", name: "Alemão", model: "Xenova/opus-mt-en-de" },
  { code: "it", name: "Italiano", model: "Xenova/opus-mt-en-it" },
  { code: "en", name: "Inglês (original)", model: null },
];

type Busy = "caption" | "translate" | "tts" | null;

export function Studio() {
  const captioner = useCaptioner();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [captionMs, setCaptionMs] = useState<number | null>(null);
  const [languages, setLanguages] = useState<Language[]>(FALLBACK_LANGUAGES);
  const [target, setTarget] = useState("pt");
  const [translation, setTranslation] = useState<TranslationResponse | null>(null);
  const [engine, setEngine] = useState("mms");
  const [audio, setAudio] = useState<TtsResponse | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [errors, setErrors] = useState<Partial<Record<"upload" | "caption" | "translate" | "tts", string>>>({});

  const setError = useCallback(
    (key: "upload" | "caption" | "translate" | "tts", message?: string) => setErrors((e) => ({ ...e, [key]: message })),
    [],
  );

  useEffect(() => {
    captioner.preload(); // baixa o modelo de legenda enquanto o usuário escolhe a imagem
    api
      .languages()
      .then((list) => setLanguages([...list.filter((l) => l.code !== "en"), ...list.filter((l) => l.code === "en")]))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Libera URLs de objetos antigos (evita vazamento de memória no navegador).
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  useEffect(() => () => void (audio && URL.revokeObjectURL(audio.url)), [audio]);

  const runCaption = useCallback(
    async (image: Blob) => {
      setBusy("caption");
      setError("caption");
      try {
        const result = await captioner.caption(image);
        setCaption(result.text);
        setCaptionMs(result.elapsedMs);
        return result.text;
      } catch (e) {
        setError("caption", `Não foi possível gerar a legenda: ${errorMessage(e)}`);
        return null;
      } finally {
        setBusy(null);
      }
    },
    [captioner, setError],
  );

  const runTranslate = useCallback(
    async (text = caption, lang = target) => {
      if (!text.trim()) return null;
      setBusy("translate");
      setError("translate");
      try {
        const result = await api.translate(text, lang);
        setTranslation(result);
        return result;
      } catch (e) {
        setError("translate", errorMessage(e));
        return null;
      } finally {
        setBusy(null);
      }
    },
    [caption, target, setError],
  );

  const runTts = useCallback(
    async (text: string, lang: string) => {
      if (!text.trim()) return;
      setBusy("tts");
      setError("tts");
      try {
        setAudio(await api.tts(text, lang, engine));
      } catch (e) {
        setError("tts", errorMessage(e));
      } finally {
        setBusy(null);
      }
    },
    [engine, setError],
  );

  const runAll = async () => {
    if (!file) return;
    const text = await runCaption(file);
    if (!text) return;
    const translated = await runTranslate(text, target);
    if (translated) await runTts(translated.text, translated.target);
  };

  const onSelect = (f: File) => {
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setCaption("");
    setCaptionMs(null);
    setTranslation(null);
    setAudio(null);
    setErrors({});
    void runCaption(f);
  };

  const onClear = () => {
    setFile(null);
    setPreview(null);
    setCaption("");
    setTranslation(null);
    setAudio(null);
    setErrors({});
  };

  const speakText = translation?.text ?? caption;
  const speakLang = translation?.target ?? "en";
  const modelLoading = captioner.status === "loading";

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* 1. Imagem + legenda */}
      <Card>
        <CardHeader>
          <CardTitle>
            <ImageIcon className="size-5 text-primary" aria-hidden /> 1. Imagem e legenda
          </CardTitle>
          <CardDescription>
            A legenda é gerada no seu navegador com Transformers.js (vit-gpt2-image-captioning). A imagem não sai do seu computador.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ImageUpload
            preview={preview}
            onSelect={onSelect}
            onClear={onClear}
            onError={(m) => setError("upload", m)}
            disabled={busy !== null}
          />
          {errors.upload && <ErrorBox message={errors.upload} />}

          {modelLoading && (
            <div className="space-y-2" role="status" aria-live="polite">
              <p className="text-sm text-muted-foreground">
                {captioner.progress >= 100
                  ? "Preparando o modelo de legenda..."
                  : `Baixando o modelo de legenda (só na primeira vez): ${Math.round(captioner.progress)}%`}
              </p>
              <Progress value={captioner.progress} aria-label="Progresso do download do modelo" />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="caption" className="flex items-center gap-2 text-sm font-medium">
                <Captions className="size-4" aria-hidden /> Legenda (inglês)
              </label>
              <div className="flex gap-2">
                {captioner.device && <Badge variant="secondary">{captioner.device === "webgpu" ? "WebGPU" : "CPU (WASM)"}</Badge>}
                {captionMs !== null && <Badge variant="outline">{formatMs(captionMs)}</Badge>}
              </div>
            </div>
            {busy === "caption" ? (
              <Loading>{modelLoading ? "Aguardando o modelo carregar..." : "Analisando a imagem..."}</Loading>
            ) : (
              <Textarea
                id="caption"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Envie uma imagem para gerar a legenda. Você também pode digitar ou corrigir o texto aqui."
                aria-live="polite"
              />
            )}
            {errors.caption && <ErrorBox message={errors.caption} onRetry={file ? () => runCaption(file) : undefined} />}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={runAll} disabled={!file || busy !== null}>
              <Wand2 /> Gerar tudo (legenda, tradução e áudio)
            </Button>
            <Button variant="outline" onClick={() => file && runCaption(file)} disabled={!file || busy !== null}>
              Refazer legenda
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-6">
        {/* 2. Tradução */}
        <Card>
          <CardHeader>
            <CardTitle>
              <Languages className="size-5 text-primary" aria-hidden /> 2. Tradução
            </CardTitle>
            <CardDescription>Feita no backend Node.js com modelos OPUS-MT (Helsinki-NLP).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select value={target} onValueChange={setTarget}>
                <SelectTrigger aria-label="Idioma de destino" className="sm:w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {languages.map((l) => (
                    <SelectItem key={l.code} value={l.code}>
                      {l.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={() => runTranslate()} disabled={!caption.trim() || busy !== null}>
                Traduzir
              </Button>
            </div>
            {busy === "translate" && <Loading>Traduzindo (o primeiro uso de cada idioma baixa o modelo)...</Loading>}
            {errors.translate && <ErrorBox message={errors.translate} onRetry={() => runTranslate()} />}
            {translation && busy !== "translate" && (
              <div className="space-y-2" aria-live="polite">
                <p className="rounded-md border bg-background/40 p-3 leading-relaxed">{translation.text}</p>
                <div className="flex flex-wrap gap-2">
                  {translation.model && <Badge variant="secondary">{translation.model}</Badge>}
                  <Badge variant="outline">{formatMs(translation.elapsedMs)}</Badge>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. Áudio */}
        <Card>
          <CardHeader>
            <CardTitle>
              <AudioLines className="size-5 text-primary" aria-hidden /> 3. Áudio
            </CardTitle>
            <CardDescription>Síntese de fala no microsserviço Python/Flask (MMS-TTS da Meta; Bark opcional).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select value={engine} onValueChange={setEngine}>
                <SelectTrigger aria-label="Motor de voz" className="sm:w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mms">MMS-TTS (rápido)</SelectItem>
                  <SelectItem value="bark">Bark small (lento, se ativado)</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={() => runTts(speakText, speakLang)} disabled={!speakText.trim() || busy !== null}>
                <Play /> Gerar áudio {translation ? `(${translation.target})` : "(en)"}
              </Button>
            </div>
            {busy === "tts" && <Loading>Sintetizando a fala...</Loading>}
            {errors.tts && <ErrorBox message={errors.tts} onRetry={() => runTts(speakText, speakLang)} />}
            {audio && busy !== "tts" && (
              <div className="space-y-3">
                <audio controls src={audio.url} className="w-full" aria-label="Áudio gerado" />
                <div className="flex flex-wrap items-center gap-2">
                  {audio.model && <Badge variant="secondary">{audio.model}</Badge>}
                  {audio.elapsedSeconds !== null && <Badge variant="outline">gerado em {audio.elapsedSeconds.toFixed(1)} s</Badge>}
                  {audio.durationSeconds !== null && <Badge variant="outline">{audio.durationSeconds.toFixed(1)} s de áudio</Badge>}
                  <Button asChild variant="outline" size="sm" className="ml-auto">
                    <a href={audio.url} download={`legenda-${speakLang}.wav`}>
                      <Download /> Baixar .wav
                    </a>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
