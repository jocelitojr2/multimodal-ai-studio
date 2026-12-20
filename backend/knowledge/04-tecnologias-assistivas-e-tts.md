# Tecnologias assistivas e síntese de fala

## Leitores de tela

Leitores de tela são programas que convertem o conteúdo da tela em fala ou em braille. Exemplos conhecidos são o NVDA (gratuito, para Windows), o JAWS, o VoiceOver (Apple) e o TalkBack (Android). Para funcionarem bem, as páginas precisam de HTML semântico, títulos bem estruturados, rótulos em botões e campos, e texto alternativo nas imagens.

## Síntese de fala (Text-to-Speech)

A síntese de fala, ou TTS (Text-to-Speech), transforma texto escrito em áudio. Os sistemas modernos usam redes neurais que geram a forma de onda do som diretamente a partir do texto. O TTS ajuda pessoas com deficiência visual, dislexia ou baixa alfabetização, e também quem prefere ouvir o conteúdo enquanto faz outras atividades.

## Modelos de TTS abertos

O MMS-TTS, da Meta, faz parte do projeto Massively Multilingual Speech e oferece modelos VITS para mais de mil idiomas. Cada modelo tem cerca de 36 milhões de parâmetros e roda rapidamente em CPU. O Bark, da Suno, é um modelo generativo de áudio baseado em transformers, capaz de produzir fala mais expressiva e até sons não verbais, mas é bem mais pesado e lento sem GPU. O Kokoro-82M é outra opção leve, com vozes naturais em alguns idiomas.

## Tradução como recurso de acessibilidade

A tradução automática amplia o acesso para pessoas que não dominam o idioma original do conteúdo. Modelos de tradução neural, como os da família OPUS-MT do grupo Helsinki-NLP, são treinados com corpora paralelos e funcionam em CPU com boa velocidade. A Libras, Língua Brasileira de Sinais, é uma língua própria, reconhecida pela Lei nº 10.436/2002, e não é coberta por tradução de texto para texto.
