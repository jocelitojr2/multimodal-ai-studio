# Multimodal AI Studio

Plataforma web multimodal que transforma imagens em conteúdo acessível: **gera uma legenda descritiva**, **traduz** para outro idioma, **converte em áudio** e ainda **responde perguntas** sobre acessibilidade digital e IA usando **RAG** sobre uma base de conhecimento própria.

Todos os modelos são públicos (Hugging Face), rodam **localmente em CPU**, sem GPU e sem nenhuma chave de API.

> Trabalho da disciplina **IA Generativa Avançada** (UniFECAF).

---

## Sumário

1. [Problema e solução](#1-problema-e-solução)
2. [Arquitetura](#2-arquitetura)
3. [Modelos públicos utilizados](#3-modelos-públicos-utilizados)
4. [Tecnologias e bibliotecas](#4-tecnologias-e-bibliotecas)
5. [Como executar com Docker](#5-como-executar-com-docker-recomendado)
6. [Como executar localmente (sem Docker)](#6-como-executar-localmente-sem-docker)
7. [Configuração](#7-configuração)
8. [API](#8-api)
9. [Exemplos de entrada e saída](#9-exemplos-de-entrada-e-saída)
10. [Desempenho e otimizações para CPU](#10-desempenho-e-otimizações-para-cpu)
11. [Evidências de funcionamento](#11-evidências-de-funcionamento)
12. [Testes](#12-testes)
13. [Estrutura de pastas](#13-estrutura-de-pastas)
14. [Limitações e próximos passos](#14-limitações-e-próximos-passos)

---

## 1. Problema e solução

**Problema.** Uma empresa de tecnologia educacional precisa tornar seus conteúdos acessíveis: descrever imagens para quem não enxerga, traduzir textos para outros idiomas e oferecer versões em áudio. As soluções prontas costumam ser serviços pagos, exigem internet constante e dão pouco controle sobre os modelos.

**Solução.** O Multimodal AI Studio integra quatro capacidades de IA numa única aplicação web, usando apenas modelos públicos e execução local:

| Etapa | O que faz | Onde roda |
| --- | --- | --- |
| Legenda (Image-to-Text) | Descreve a imagem enviada | **No navegador** (Transformers.js) |
| Tradução | Traduz a legenda para pt, es, fr, de ou it | Backend **Node.js** |
| Síntese de fala (TTS) | Converte o texto em áudio `.wav` | Microsserviço **Python/Flask** |
| Consulta à base (RAG) | Responde perguntas citando as fontes | Backend **Node.js** |

A imagem nunca sai do computador do usuário: a legenda é gerada no próprio navegador.

## 2. Arquitetura

```mermaid
flowchart LR
    U([Usuário]) --> FE

    subgraph Navegador
        FE[React + Vite<br/>shadcn/ui]
        W[Web Worker<br/>Transformers.js<br/>vit-gpt2]
        FE <-- imagem / legenda --> W
    end

    FE -- "/api (HTTP/JSON)" --> NG[Nginx]
    NG --> BE

    subgraph "Backend Node.js + Express (API Gateway)"
        BE[Rotas /api]
        TR[Tradução<br/>OPUS-MT]
        RAG[RAG<br/>e5-small + Qwen2.5]
        KB[(Base de conhecimento<br/>Markdown + índice vetorial)]
        BE --> TR
        BE --> RAG
        RAG --> KB
    end

    BE -- "POST /synthesize" --> TTS

    subgraph "Microsserviço Python + Flask"
        TTS[TTS<br/>MMS-TTS / Bark]
    end
```

**Fluxo principal**

1. O usuário envia uma imagem. Um **Web Worker** com Transformers.js reduz a imagem para 384 px e gera a legenda em inglês, sem travar a interface (WebGPU quando o navegador tem, WASM/CPU caso contrário).
2. O React chama `POST /api/translate`. O backend carrega o modelo OPUS-MT do idioma escolhido (sob demanda) e devolve a tradução.
3. O React chama `POST /api/tts`. O backend repassa para o Flask (`POST /synthesize`), que gera o `.wav` com MMS-TTS. O player toca e permite baixar o áudio.
4. Na aba **Base de conhecimento**, o React chama `POST /api/rag/query`. O backend gera o embedding da pergunta, busca os trechos mais parecidos (similaridade de cosseno), entrega esses trechos ao LLM como contexto e devolve a resposta **com as fontes**.

**Comunicação entre os serviços**

| Serviço | Porta | Exposto para | Função |
| --- | --- | --- | --- |
| `frontend` (Nginx) | 8080 → 80 | Navegador | Interface; faz proxy de `/api` para o backend |
| `backend` (Node + Express) | 3001 | Frontend | API Gateway, tradução, RAG, validação e erros padronizados |
| `tts-service` (Flask + Gunicorn) | 5002 | Só a rede interna do Docker | Síntese de fala |

O navegador fala só com uma origem (o Nginx), então não há problemas de CORS em produção. O `tts-service` não é exposto para fora: só o backend o acessa.

## 3. Modelos públicos utilizados

| Etapa | Modelo | Tamanho (pesos usados) | Licença | Por que foi escolhido |
| --- | --- | --- | --- | --- |
| Legenda de imagem | [Xenova/vit-gpt2-image-captioning](https://huggingface.co/Xenova/vit-gpt2-image-captioning) (ONNX de [nlpconnect/vit-gpt2-image-captioning](https://huggingface.co/nlpconnect/vit-gpt2-image-captioning)) | ~250 MB (q8) | Apache-2.0 | Leve, roda em segundos no navegador via WASM; é o exemplo de referência do Transformers.js |
| Tradução en → pt | [Xenova/opus-mt-en-ROMANCE](https://huggingface.co/Xenova/opus-mt-en-ROMANCE) ([Helsinki-NLP](https://huggingface.co/Helsinki-NLP/opus-mt-en-ROMANCE)) com o token `>>pt_BR<<` | ~75 MB (q8) | Apache-2.0 | MarianMT pequeno e rápido em CPU; um modelo cobre várias línguas românicas |
| Tradução en → es / fr / de / it | [Xenova/opus-mt-en-es](https://huggingface.co/Xenova/opus-mt-en-es), [en-fr](https://huggingface.co/Xenova/opus-mt-en-fr), [en-de](https://huggingface.co/Xenova/opus-mt-en-de), [en-it](https://huggingface.co/Xenova/opus-mt-en-it) | ~75 MB cada (q8) | Apache-2.0 / CC-BY-4.0 | Um modelo especializado por par, carregado só quando o idioma é pedido |
| Síntese de fala (padrão) | [facebook/mms-tts](https://huggingface.co/facebook/mms-tts) (`mms-tts-por`, `-eng`, `-spa`, `-fra`, `-deu`, `-ita`) | ~145 MB por idioma | CC-BY-NC-4.0 | Arquitetura VITS com ~36 M de parâmetros: gera áudio mais rápido que o tempo real em CPU |
| Síntese de fala (opcional) | [suno/bark-small](https://huggingface.co/suno/bark-small) | ~1,6 GB | MIT | Modelo generativo citado no enunciado; voz mais expressiva, mas lento sem GPU. Desligado por padrão (`TTS_ENABLE_BARK=true`) |
| Embeddings do RAG | [Xenova/multilingual-e5-small](https://huggingface.co/Xenova/multilingual-e5-small) ([intfloat](https://huggingface.co/intfloat/multilingual-e5-small)) | ~120 MB (q8) | MIT | Busca semântica de boa qualidade em português, vetores de 384 dimensões |
| Geração da resposta do RAG | [onnx-community/Qwen2.5-0.5B-Instruct](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct) ([Qwen](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct)) | ~500 MB (q4) | Apache-2.0 | Menor LLM instruído com bom português que roda em CPU. Opção de mais qualidade: `onnx-community/Qwen2.5-1.5B-Instruct` |

**Critérios de escolha:** rodar em CPU comum, ter versão ONNX quantizada (para o Transformers.js) ou ser pequeno o bastante em PyTorch, licença aberta e documentação no Hugging Face.

> **Nota de licença:** o MMS-TTS é CC-BY-NC-4.0 (uso não comercial), adequado para um protótipo acadêmico. Para um produto comercial, a troca natural é o Bark (MIT) ou o Kokoro-82M (Apache-2.0).

## 4. Tecnologias e bibliotecas

| Camada | Tecnologias |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 4, shadcn/ui (Radix UI + CVA), lucide-react, `@huggingface/transformers` 3 |
| Backend | Node.js 22, Express 4, TypeScript, `@huggingface/transformers` 3 (ONNX Runtime), `@langchain/textsplitters`, zod, helmet, express-rate-limit |
| TTS | Python 3.11, Flask 3, Gunicorn, PyTorch 2.5 (CPU), Transformers 4.46, NumPy |
| Infra | Docker, Docker Compose, Nginx |
| Testes | Vitest + Supertest (Node e frontend), pytest (Python) |

## 5. Como executar com Docker (recomendado)

Pré-requisitos: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (ou Docker Engine + Compose v2) e cerca de **6 GB de RAM livres** (no Docker Desktop, em Settings > Resources) e **5 GB de disco** para imagens e modelos.

```bash
git clone <url-do-seu-repositorio> multimodal-ai-studio
cd multimodal-ai-studio
cp .env.example .env        # opcional: só se quiser mudar algo
docker compose up --build
```

Abra **http://localhost:8080**.

- A primeira subida demora (build das imagens e download dos modelos, que ficam em volumes do Docker). As seguintes são rápidas.
- O primeiro uso de cada recurso baixa o modelo correspondente; a interface mostra o progresso e o estado de cada serviço no cabeçalho.
- Para parar: `Ctrl+C` e `docker compose down`. Para apagar também os modelos baixados: `docker compose down -v`.

## 6. Como executar localmente (sem Docker)

Pré-requisitos: **Node.js 20+** e **Python 3.10+**. Use três terminais.

**1. tts-service (Python/Flask)**

```bash
cd tts-service
python -m venv .venv
# Windows: .venv\Scripts\activate    |    Linux/macOS: source .venv/bin/activate
pip install torch==2.5.1 --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-dev.txt
python -m app.main                      # http://localhost:5002
```

**2. backend (Node/Express)**

```bash
cd backend
npm install
npm run dev                             # http://localhost:3001
```

**3. frontend (React/Vite)**

```bash
cd frontend
npm install
npm run dev                             # http://localhost:5173
```

No modo de desenvolvimento, o Vite encaminha `/api` para `http://localhost:3001`.

## 7. Configuração

Todas as opções têm valores padrão; nenhuma é obrigatória e **não há segredos**. Veja [`.env.example`](.env.example).

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `FRONTEND_PORT` | `8080` | Porta da interface no Docker |
| `RAG_LLM_MODEL` | `onnx-community/Qwen2.5-0.5B-Instruct` | LLM do RAG (`...Qwen2.5-1.5B-Instruct` para mais qualidade, ~5 GB de RAM) |
| `RAG_LLM_ENABLED` | `true` | `false` responde só com os trechos encontrados (modo extrativo, bem mais leve) |
| `RAG_TOP_K` / `RAG_MIN_SCORE` | `3` / `0.78` | Quantos trechos recuperar e a similaridade mínima para usá-los |
| `TRANSLATION_MAX_LOADED_MODELS` | `2` | Máximo de modelos de tradução na memória ao mesmo tempo |
| `TTS_DEFAULT_ENGINE` | `mms` | Motor de voz padrão (`mms` ou `bark`) |
| `TTS_ENABLE_BARK` | `false` | Ativa o Bark small |
| `TTS_MAX_CHARS` | `600` | Limite de caracteres por pedido de áudio |
| `TTS_TORCH_THREADS` | `2` | Threads do PyTorch no TTS |
| `BACKEND_MEMORY_LIMIT` / `TTS_MEMORY_LIMIT` | `6g` / `2g` | Limites de memória dos containers |

**Base de conhecimento:** são os arquivos `.md` em [`backend/knowledge/`](backend/knowledge). Para trocar o assunto, edite ou adicione arquivos Markdown; o índice vetorial é refeito automaticamente quando o conteúdo muda (ou rode `npm run index` no backend).

## 8. API

| Método e rota | Corpo | Resposta |
| --- | --- | --- |
| `GET /api/health` | — | Estado do backend, do TTS e do índice RAG |
| `GET /api/translate/languages` | — | Idiomas e modelos |
| `POST /api/translate` | `{ "text": "...", "target": "pt" }` | `{ text, source, target, model, elapsedMs }` |
| `POST /api/tts` | `{ "text": "...", "language": "pt", "engine": "mms" }` | Arquivo `audio/wav` + cabeçalhos `X-TTS-*` |
| `GET /api/tts/voices` | — | Motores e idiomas disponíveis |
| `POST /api/rag/query` | `{ "question": "..." }` | `{ answer, mode, sources[], model, elapsedMs }` |
| `GET /api/rag/sources` | — | Documentos indexados |

Erros sempre voltam como `{ "error": "codigo", "message": "mensagem em português" }`, com o status HTTP adequado (400, 413, 422, 503, 504...).

Exemplos com `curl`:

```bash
curl -X POST http://localhost:3001/api/translate -H "Content-Type: application/json" \
     -d '{"text":"A cat laying on a blanket on a couch.","target":"pt"}'

curl -X POST http://localhost:3001/api/tts -H "Content-Type: application/json" \
     -d '{"text":"Um gato deitado num cobertor num sofá.","language":"pt"}' --output gato.wav

curl -X POST http://localhost:3001/api/rag/query -H "Content-Type: application/json" \
     -d '{"question":"Qual é o contraste mínimo exigido pela WCAG no nível AA?"}'
```

## 9. Exemplos de entrada e saída

Resultados reais obtidos durante o desenvolvimento (CPU de 4 núcleos, sem GPU):

**Imagem → legenda → tradução → áudio**

| Etapa | Entrada | Saída |
| --- | --- | --- |
| Legenda (navegador, WASM) | Foto de dois gatos deitados num sofá | "A cat laying on a blanket on a couch." (3,3 s) |
| Tradução (pt) | Legenda acima | "Um gato deitado num cobertor num sofá." (2,2 s) |
| Áudio (MMS-TTS, pt) | Tradução acima | `.wav` de 3,6 s, 16 kHz |

**Tradução da frase** "A man riding a bike down a city street next to parked cars."

| Idioma | Saída |
| --- | --- |
| pt | Um homem montando uma bicicleta numa rua da cidade perto de carros estacionados. |
| es | Un hombre que camina en bicicleta por una calle de la ciudad al lado de coches estacionados. |
| fr | Un homme qui roule à vélo dans une rue de la ville à côté des voitures garées. |
| de | Ein Mann fährt ein Fahrrad in einer Stadtstraße neben geparkten Autos. |
| it | Un uomo che va in bicicletta in una strada vicino a macchine parcheggiate. |

**RAG**

| Pergunta | Resposta | Fontes |
| --- | --- | --- |
| Qual é o contraste mínimo exigido pela WCAG no nível AA? | "O contraste mínimo exigido pela WCAG no nível AA é de pelo menos 4,5 para 1 entre texto normal e fundo, e 3 para 1 para texto grande." | `02-wcag.md` (similaridade 0,90) |
| O que é audiodescrição? | "A audiodescrição é a narrativa dos dados visuais importantes de um vídeo, imagem ou evento, focado diretamente para pessoas cegas ou com baixa visão." | `03-texto-alternativo-e-legendas.md` (0,93) |
| Quem ganhou a Copa do Mundo de 2002? | "Não encontrei essa informação na base de conhecimento..." (o LLM nem é chamado) | nenhuma: abaixo da similaridade mínima |

## 10. Desempenho e otimizações para CPU

Medições na máquina de desenvolvimento (4 núcleos, sem GPU), com os modelos já baixados:

| Operação | Tempo | Memória |
| --- | --- | --- |
| Legenda de imagem (navegador, WASM q8) | ~3 s | no navegador |
| Tradução de uma frase | ~2 s (primeiro uso de cada idioma: ~6 s) | ~400 MB por modelo |
| Áudio de 6 s (MMS-TTS) | ~4 s | ~760 MB no tts-service |
| Resposta RAG (Qwen2.5-0.5B q4) | 5 a 16 s (primeira: ~40 s, carregamento) | ~2,8 GB no backend |
| Resposta RAG (Qwen2.5-1.5B q4) | ~16 s | ~4,9 GB |

**O que foi feito para caber em computadores comuns:**

- **Quantização:** pesos em 8 bits (q8) para legenda, tradução e embeddings, e 4 bits (q4) para o LLM.
- **Carregamento preguiçoso:** cada modelo só é baixado e carregado no primeiro uso, e fica em cache.
- **Cache LRU de modelos:** no máximo 2 modelos de tradução e 2 de voz na memória; o menos usado é descarregado.
- **Processamento no navegador:** a legenda roda no computador do usuário, num Web Worker, com a imagem reduzida para 384 px.
- **Multithread no navegador:** cabeçalhos COOP/COEP liberam `SharedArrayBuffer` para o ONNX Runtime usar vários núcleos; o runtime WASM é servido pelo próprio app (sem CDN).
- **Uma inferência pesada por vez:** fila para o LLM e trava no TTS, evitando picos de memória.
- **Trechos por seção:** a base é dividida primeiro pelos subtítulos (`##`) e só depois pelo tamanho, então cada trecho fala de um assunto só; isso melhorou bastante a precisão das respostas.
- **Índice vetorial persistido:** os embeddings da base são calculados uma vez e salvos em JSON; só são refeitos se a base mudar.
- **Texto em trechos:** tradução e TTS processam frases curtas, o que limita o uso de memória por inferência.
- **Docker enxuto:** PyTorch CPU (bem menor que a versão CUDA), imagens `slim`, build em múltiplos estágios, volumes para os modelos, limites de memória e healthchecks.
- **Proteções:** limite de tamanho de texto, rate limit por IP e timeouts em todas as chamadas.

## 11. Evidências de funcionamento

As capturas ficam em [`docs/evidencias/`](docs/evidencias).

| Recurso | Captura |
| --- | --- |
| Chat RAG com fontes | ![Chat RAG respondendo sobre contraste WCAG com as fontes citadas](docs/evidencias/03-rag.png) |
| Estúdio: legenda, tradução e áudio | ![Estúdio: legenda, tradução e áudio](docs/evidencias/02-estudio.png) |
| `docker compose up` com os 3 serviços saudáveis | ![docker compose up](docs/evidencias/04-docker.png) |
| Áudio gerado | <audio controls src="docs/evidencias/legenda-pt.wav"></audio> |

## 12. Testes

```bash
cd backend && npm test            # 16 testes: rotas, erros, cache LRU e RAG (com modelos falsos)
cd frontend && npm test           # cliente da API e utilitários
cd tts-service && pytest -q       # 9 testes: API, validação e divisão de texto
```

Os testes automáticos usam modelos falsos para rodar em segundos. Para testar com os modelos reais:

```bash
cd backend
npx tsx src/scripts/smokeTranslate.ts   # traduz uma frase nos 5 idiomas
npx tsx src/scripts/smokeRag.ts         # faz 4 perguntas ao RAG
```

## 13. Estrutura de pastas

```
multimodal-ai-studio/
├── docker-compose.yml
├── .env.example
├── docs/evidencias/            # capturas de tela e áudios de exemplo
├── frontend/                   # React + Vite + Tailwind + shadcn/ui
│   ├── Dockerfile, nginx.conf
│   ├── scripts/copy-ort.mjs    # copia o runtime WASM do ONNX para public/ort
│   └── src/
│       ├── components/ui/      # componentes shadcn/ui
│       ├── components/studio/  # Studio (fluxo principal) e ImageUpload
│       ├── components/rag/     # RagChat
│       ├── hooks/              # useCaptioner (Web Worker), useHealth
│       ├── workers/caption.worker.ts
│       └── lib/api.ts          # cliente da API
├── backend/                    # Node + Express + TypeScript
│   ├── Dockerfile
│   ├── knowledge/              # base de conhecimento (Markdown)
│   └── src/
│       ├── routes/             # translate, tts, rag, health
│       ├── services/           # translator, ragService, vectorStore, knowledge, models, ttsClient
│       ├── lib/                # cache LRU, erros, texto, Transformers.js
│       ├── middleware/errorHandler.ts
│       └── scripts/            # buildIndex e testes com modelos reais
└── tts-service/                # Python + Flask
    ├── Dockerfile
    ├── app/
    │   ├── engines/            # mms.py, bark.py
    │   ├── routes.py, main.py, registry.py, audio.py, text.py
    └── tests/
```

## 14. Limitações e próximos passos

- A legenda sai em inglês e pode errar detalhes (por exemplo, contar "um gato" quando há dois). Por isso o texto é editável antes de traduzir.
- A tradução para português usa o token `>>pt_BR<<`, mas o modelo en-ROMANCE às vezes produz construções do português europeu (por exemplo, "a chutar" em vez de "chutando").
- O LLM de 0,5 B às vezes simplifica ou distorce o contexto; o 1,5 B responde melhor, ao custo de mais memória. As fontes sempre aparecem para conferência.
- O MMS-TTS tem uma voz por idioma e licença não comercial.
- Evoluções possíveis: modelos de legenda multilíngues (Florence-2), mais idiomas com NLLB-200, banco vetorial dedicado (SQLite/pgvector), upload de PDFs para a base, streaming das respostas e fila de tarefas para muitos usuários.

---

Desenvolvido como protótipo acadêmico. Os modelos pertencem aos seus autores e seguem as licenças indicadas nos links.
