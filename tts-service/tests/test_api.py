"""Testes da API com um motor falso (não baixa modelos)."""
import io
import wave

import numpy as np
import pytest

from app.config import Settings
from app.engines.base import SynthesisResult, TTSEngine
from app.errors import UnsupportedLanguage
from app.main import create_app
from app.registry import EngineRegistry
from app.text import split_sentences


class FakeEngine(TTSEngine):
    name = "fake"

    def __init__(self):
        self.calls = []

    def languages(self):
        return ["pt", "en"]

    def synthesize(self, text, language):
        if language not in self.languages():
            raise UnsupportedLanguage(f"Idioma '{language}' não suportado.")
        self.calls.append(text)
        return SynthesisResult(np.full(1600, 0.1, dtype=np.float32), 16000, "fake/model")


@pytest.fixture
def engine():
    return FakeEngine()


@pytest.fixture
def client(engine):
    app = create_app(Settings(max_chars=300), EngineRegistry({"fake": engine}, "fake"))
    return app.test_client()


def test_health(client):
    assert client.get("/health").get_json() == {"status": "ok"}


def test_voices(client):
    body = client.get("/voices").get_json()
    assert body["engines"][0]["name"] == "fake"
    assert body["engines"][0]["default"] is True


def test_synthesize_returns_valid_wav(client, engine):
    res = client.post("/synthesize", json={"text": "Olá mundo. Tudo bem?", "language": "pt"})
    assert res.status_code == 200
    assert res.mimetype == "audio/wav"
    with wave.open(io.BytesIO(res.data)) as wav:
        assert wav.getframerate() == 16000
        assert wav.getnchannels() == 1
        assert wav.getnframes() == 1600  # um trecho, sem silêncio extra no fim
    assert res.headers["X-TTS-Engine"] == "fake"
    assert engine.calls == ["Olá mundo. Tudo bem?"]


@pytest.mark.parametrize(
    "payload, status, code",
    [
        ({}, 400, "bad_request"),
        ({"text": "   "}, 400, "bad_request"),
        ({"text": "x" * 301}, 400, "bad_request"),
        ({"text": "hola", "language": "xx"}, 422, "unsupported_language"),
        ({"text": "oi", "engine": "bark"}, 503, "engine_unavailable"),
    ],
)
def test_synthesize_errors(client, payload, status, code):
    res = client.post("/synthesize", json=payload)
    assert res.status_code == status
    assert res.get_json()["error"] == code


def test_split_sentences_respects_limit():
    text = "Primeira frase curta. " + "palavra " * 80 + "fim."
    chunks = split_sentences(text, max_len=100)
    assert all(len(c) <= 100 for c in chunks)
    assert " ".join(chunks).split() == text.split()
