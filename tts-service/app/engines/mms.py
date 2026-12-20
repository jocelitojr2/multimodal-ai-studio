"""MMS-TTS (Meta, arquitetura VITS): um modelo pequeno (~36 M parâmetros) por idioma.

Fonte: https://huggingface.co/facebook/mms-tts
"""
from __future__ import annotations

import logging
import threading
from collections import OrderedDict

import numpy as np

from ..errors import UnsupportedLanguage
from .base import SynthesisResult, TTSEngine

log = logging.getLogger(__name__)


class MMSEngine(TTSEngine):
    name = "mms"

    def __init__(self, models: dict[str, str], max_loaded: int = 2):
        self._models = models
        self._max_loaded = max(1, max_loaded)
        # Cache LRU: idioma -> (tokenizer, modelo). Descarrega o menos usado.
        self._cache: OrderedDict[str, tuple] = OrderedDict()
        self._lock = threading.Lock()

    def languages(self) -> list[str]:
        return sorted(self._models)

    def _load(self, language: str):
        if language in self._cache:
            self._cache.move_to_end(language)
            return self._cache[language]

        import torch
        from transformers import AutoTokenizer, VitsModel

        model_id = self._models[language]
        log.info("Carregando %s ...", model_id)
        tokenizer = AutoTokenizer.from_pretrained(model_id)
        model = VitsModel.from_pretrained(model_id)
        model.eval()
        self._cache[language] = (tokenizer, model, torch)
        while len(self._cache) > self._max_loaded:
            evicted, _ = self._cache.popitem(last=False)
            log.info("Descarregando modelo MMS de '%s' para liberar memória", evicted)
        return self._cache[language]

    def synthesize(self, text: str, language: str) -> SynthesisResult:
        if language not in self._models:
            raise UnsupportedLanguage(
                f"Idioma '{language}' não suportado pelo MMS. Use: {', '.join(self.languages())}."
            )
        # Um pedido por vez: evita picos de memória com vários modelos rodando juntos.
        with self._lock:
            tokenizer, model, torch = self._load(language)
            inputs = tokenizer(text, return_tensors="pt")
            if inputs["input_ids"].shape[-1] == 0:
                return SynthesisResult(np.zeros(1, dtype=np.float32), model.config.sampling_rate, self._models[language])
            torch.manual_seed(42)  # VITS é estocástico; semente fixa deixa a saída reproduzível
            with torch.inference_mode():
                waveform = model(**inputs).waveform
        return SynthesisResult(
            waveform=waveform.squeeze().cpu().numpy().astype(np.float32),
            sample_rate=int(model.config.sampling_rate),
            model_id=self._models[language],
        )
