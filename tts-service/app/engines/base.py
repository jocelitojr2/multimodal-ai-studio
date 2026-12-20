"""Contrato comum dos motores de TTS."""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass

import numpy as np


@dataclass
class SynthesisResult:
    waveform: np.ndarray
    sample_rate: int
    model_id: str


class TTSEngine(ABC):
    name: str

    @abstractmethod
    def languages(self) -> list[str]:
        """Códigos ISO 639-1 suportados (ex.: "pt", "en")."""

    @abstractmethod
    def synthesize(self, text: str, language: str) -> SynthesisResult:
        """Gera a forma de onda de um texto curto."""

    def info(self) -> dict:
        return {"name": self.name, "languages": self.languages()}
