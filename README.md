# Multimodal AI Studio

Plataforma web multimodal (imagem → legenda → tradução → áudio, mais consulta RAG) com modelos públicos do Hugging Face rodando em CPU.

> README em construção: será completado ao final do desenvolvimento.

## Serviços

| Pasta | Tecnologia | Função |
| --- | --- | --- |
| `frontend/` | React + TypeScript + Vite + Tailwind + shadcn/ui | Interface e legenda de imagens no navegador (Transformers.js) |
| `backend/` | Node.js + Express + TypeScript | API Gateway, tradução e RAG |
| `tts-service/` | Python + Flask | Síntese de fala (MMS-TTS; Bark opcional) |

## tts-service (rodando sozinho)

```bash
cd tts-service
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install torch==2.5.1 --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-dev.txt
python -m app.main                                   # http://localhost:5002
curl -X POST http://localhost:5002/synthesize -H "Content-Type: application/json" \
     -d '{"text":"Olá, mundo!","language":"pt"}' --output ola.wav
pytest -q
```
