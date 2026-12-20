"""Configuração do serviço de TTS, lida de variáveis de ambiente."""
from __future__ import annotations

import os
from dataclasses import dataclass, field


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, default))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    # Motor padrão: "mms" (leve, rápido em CPU) ou "bark" (mais expressivo, lento).
    default_engine: str = os.getenv("TTS_DEFAULT_ENGINE", "mms")
    # Liga o motor Bark (baixa ~1,6 GB na primeira chamada).
    enable_bark: bool = os.getenv("TTS_ENABLE_BARK", "false").lower() == "true"
    # Limite de caracteres por pedido, para proteger CPU e memória.
    max_chars: int = _int("TTS_MAX_CHARS", 600)
    # Quantos modelos MMS (um por idioma) podem ficar carregados ao mesmo tempo.
    max_loaded_models: int = _int("TTS_MAX_LOADED_MODELS", 2)
    # Threads do PyTorch. 0 = deixar o PyTorch decidir.
    torch_threads: int = _int("TTS_TORCH_THREADS", 0)
    mms_models: dict[str, str] = field(
        default_factory=lambda: {
            "pt": "facebook/mms-tts-por",
            "en": "facebook/mms-tts-eng",
            "es": "facebook/mms-tts-spa",
            "fr": "facebook/mms-tts-fra",
            "de": "facebook/mms-tts-deu",
            "it": "facebook/mms-tts-ita",
        }
    )
    bark_model: str = os.getenv("TTS_BARK_MODEL", "suno/bark-small")


settings = Settings()
