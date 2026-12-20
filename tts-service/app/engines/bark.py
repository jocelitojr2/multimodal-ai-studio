"""Bark small (Suno): modelo generativo de áudio citado no enunciado.

Mais expressivo, porém pesado para CPU (~1,6 GB e dezenas de segundos por frase).
Fica desligado por padrão (TTS_ENABLE_BARK=true para ligar).
Fonte: https://huggingface.co/suno/bark-small
"""
from __future__ import annotations

import logging
import threading

import numpy as np

from ..errors import UnsupportedLanguage
from .base import SynthesisResult, TTSEngine

log = logging.getLogger(__name__)

# Vozes pré-definidas do Bark por idioma.
_PRESETS = {
    "pt": "v2/pt_speaker_1",
    "en": "v2/en_speaker_6",
    "es": "v2/es_speaker_1",
    "fr": "v2/fr_speaker_1",
    "de": "v2/de_speaker_1",
    "it": "v2/it_speaker_1",
}


class BarkEngine(TTSEngine):
    name = "bark"

    def __init__(self, model_id: str):
        self._model_id = model_id
        self._bundle = None
        self._lock = threading.Lock()

    def languages(self) -> list[str]:
        return sorted(_PRESETS)

    def _load(self):
        if self._bundle is None:
            import torch
            from transformers import AutoProcessor, BarkModel

            log.info("Carregando %s (pode demorar na primeira vez) ...", self._model_id)
            processor = AutoProcessor.from_pretrained(self._model_id)
            model = BarkModel.from_pretrained(self._model_id)
            model.eval()
            self._bundle = (processor, model, torch)
        return self._bundle

    def synthesize(self, text: str, language: str) -> SynthesisResult:
        if language not in _PRESETS:
            raise UnsupportedLanguage(
                f"Idioma '{language}' não suportado pelo Bark. Use: {', '.join(self.languages())}."
            )
        with self._lock:
            processor, model, torch = self._load()
            inputs = processor(text, voice_preset=_PRESETS[language], return_tensors="pt")
            torch.manual_seed(42)
            with torch.inference_mode():
                audio = model.generate(**inputs, do_sample=True)
        return SynthesisResult(
            waveform=audio.squeeze().cpu().numpy().astype(np.float32),
            sample_rate=int(model.generation_config.sample_rate),
            model_id=self._model_id,
        )
