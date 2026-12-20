# Sobre o Multimodal AI Studio

## Objetivo da plataforma

O Multimodal AI Studio é um protótipo acadêmico que transforma conteúdos digitais em experiências acessíveis. O usuário envia uma imagem, recebe uma legenda descritiva gerada por IA, traduz a legenda para outro idioma e ouve o resultado em áudio. A plataforma também responde perguntas sobre acessibilidade digital e IA com base em uma base de conhecimento própria, usando RAG.

## Arquitetura

A interface é feita em React com TypeScript, Vite, Tailwind CSS e shadcn/ui. A legenda da imagem é gerada no navegador com Transformers.js. O backend em Node.js com Express funciona como API Gateway: faz a tradução, consulta a base de conhecimento e repassa os pedidos de áudio. O microsserviço em Python com Flask faz a síntese de fala. Os três serviços rodam em containers Docker orquestrados pelo Docker Compose.

## Modelos utilizados

A legenda usa o modelo vit-gpt2-image-captioning, que combina um codificador ViT com o decodificador GPT-2 e gera legendas em inglês. A tradução usa modelos OPUS-MT do Helsinki-NLP para português, espanhol, francês, alemão e italiano. A síntese de fala usa o MMS-TTS da Meta, com o Bark small como opção. O RAG usa o multilingual-e5-small para embeddings e o Qwen2.5-0.5B-Instruct para gerar as respostas.

## Execução sem GPU

Todos os modelos foram escolhidos para rodar em CPU. A plataforma usa pesos quantizados, carrega cada modelo apenas no primeiro uso, mantém no máximo dois modelos de tradução na memória e guarda os modelos baixados em volumes do Docker para não baixá-los de novo.
