# IA generativa, modelos públicos e RAG

## Modelos públicos e o Hugging Face

O Hugging Face é uma plataforma que hospeda centenas de milhares de modelos de IA abertos, com cartões de modelo que descrevem licença, dados de treino e limitações. Usar modelos públicos permite processar dados localmente, sem enviar informações para serviços pagos, e dá controle sobre a versão e o comportamento do modelo.

## Transformers.js

O Transformers.js é a versão em JavaScript da biblioteca Transformers. Ele executa modelos no formato ONNX diretamente no navegador ou no Node.js, usando WebAssembly ou WebGPU. Isso permite, por exemplo, gerar legendas de imagens no próprio computador do usuário, sem enviar a imagem para um servidor.

## Quantização

Quantização é a técnica de representar os pesos de um modelo com menos bits, por exemplo 8 bits (q8) ou 4 bits (q4) em vez de 32 bits. Isso reduz o tamanho do modelo em até 4 a 8 vezes e acelera a execução em CPU, com pequena perda de qualidade. É uma das principais estratégias para rodar IA em computadores comuns, sem GPU.

## RAG: geração aumentada por recuperação

RAG (Retrieval-Augmented Generation) é uma técnica em que o sistema primeiro busca trechos relevantes em uma base de conhecimento e depois entrega esses trechos ao modelo de linguagem como contexto para gerar a resposta. Isso reduz alucinações, permite citar fontes e atualizar o conhecimento sem treinar o modelo novamente.

## Embeddings e busca vetorial

No RAG, cada trecho da base é convertido em um embedding, um vetor numérico que representa o significado do texto. A pergunta do usuário também vira um vetor, e a busca encontra os trechos com maior similaridade de cosseno. Modelos como o multilingual-e5-small geram embeddings de 384 dimensões e funcionam bem em português.
