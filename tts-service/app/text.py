"""Divisão do texto em trechos curtos: reduz o pico de memória e o tempo por inferência."""
from __future__ import annotations

import re

_SENTENCE_END = re.compile(r"(?<=[.!?;:])\s+")


def split_sentences(text: str, max_len: int = 200) -> list[str]:
    text = re.sub(r"\s+", " ", text).strip()
    if not text:
        return []
    chunks: list[str] = []
    current = ""
    for sentence in _SENTENCE_END.split(text):
        # Frase maior que o limite: quebra por vírgula ou, em último caso, por palavras.
        pieces = [sentence] if len(sentence) <= max_len else _split_long(sentence, max_len)
        for piece in pieces:
            if current and len(current) + 1 + len(piece) > max_len:
                chunks.append(current)
                current = piece
            else:
                current = f"{current} {piece}".strip()
    if current:
        chunks.append(current)
    return chunks


def _split_long(sentence: str, max_len: int) -> list[str]:
    parts: list[str] = []
    current = ""
    for word in sentence.split(" "):
        if current and len(current) + 1 + len(word) > max_len:
            parts.append(current)
            current = word
        else:
            current = f"{current} {word}".strip()
    if current:
        parts.append(current)
    return parts
