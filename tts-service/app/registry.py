"""Registro dos motores de TTS disponíveis (instanciados sem carregar pesos)."""
from __future__ import annotations

from .config import Settings
from .engines.base import TTSEngine
from .errors import EngineUnavailable


class EngineRegistry:
    def __init__(self, engines: dict[str, TTSEngine], default: str):
        if default not in engines:
            default = next(iter(engines))
        self._engines = engines
        self.default = default

    @classmethod
    def from_settings(cls, settings: Settings) -> "EngineRegistry":
        from .engines.mms import MMSEngine

        engines: dict[str, TTSEngine] = {
            "mms": MMSEngine(settings.mms_models, settings.max_loaded_models)
        }
        if settings.enable_bark:
            from .engines.bark import BarkEngine

            engines["bark"] = BarkEngine(settings.bark_model)
        return cls(engines, settings.default_engine)

    def get(self, name: str | None) -> TTSEngine:
        key = (name or self.default).lower()
        if key not in self._engines:
            raise EngineUnavailable(
                f"Motor '{key}' indisponível. Motores ativos: {', '.join(self._engines)}."
            )
        return self._engines[key]

    def describe(self) -> list[dict]:
        return [e.info() | {"default": n == self.default} for n, e in self._engines.items()]
